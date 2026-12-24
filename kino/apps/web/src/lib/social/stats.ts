import "server-only";

import { WatchEntry } from "@/lib/db/models/watch-entry";
import { getGenreNames, getTitleMeta, titleKey, type TitleKey } from "@/lib/tmdb/meta";
import { allowedVisibilities, canView } from "./access";
import { STAT_KEYS, type ProfileStats, type StatKey } from "./constants";
import { withEpisodes, type StoredEntry } from "./content";
import type { ProfileContext } from "./profile";

const TOP = 8;

export function visibleStatKeys(context: ProfileContext): StatKey[] {
  return STAT_KEYS.filter(key =>
    canView(
      context.profile.relationship,
      context.privacy,
      "stats",
      context.record.statVisibility?.[key],
    ),
  );
}

export async function findStatEntries(context: ProfileContext): Promise<StoredEntry[]> {
  const allowed = allowedVisibilities(context.profile.relationship, context.privacy.isPrivate);

  const entries = await WatchEntry.find({
    userId: context.profile.id,
    status: { $ne: "dropped" },
    $or: [{ visibility: null }, { visibility: { $in: allowed } }],
  }).lean<StoredEntry[]>();

  return entries.map(withEpisodes);
}

function tally<T>(values: T[], key: (value: T) => string) {
  const counts = new Map<string, { value: T; count: number }>();
  for (const value of values) {
    const id = key(value);
    const current = counts.get(id);
    if (current) current.count += 1;
    else counts.set(id, { value, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

export async function getProfileStats(
  context: ProfileContext,
  requested: readonly StatKey[] = STAT_KEYS,
): Promise<ProfileStats> {
  const visible = visibleStatKeys(context).filter(key => requested.includes(key));
  const stats: ProfileStats = {
    visible,
    pending: 0,
    movies: 0,
    shows: 0,
    episodes: 0,
    watchTime: 0,
    averageRating: null,
    ratingCount: 0,
    distribution: [],
    genres: [],
    decades: [],
    languages: [],
    countries: [],
    actors: [],
    directors: [],
    patterns: [],
  };
  if (!visible.length) return stats;

  const has = (key: StatKey) => visible.includes(key);
  const entries = await findStatEntries(context);
  const watched = entries.filter(e => e.status === "watched");
  const seen = entries.filter(e => e.status === "watched" || e.watchedEpisodes.length > 0);

  const needsMeta = visible.some(key =>
    ["episodes", "watchTime", "genres", "decades", "languages", "actors", "directors"].includes(
      key,
    ),
  );
  const { map, pending } = needsMeta
    ? await getTitleMeta(seen)
    : { map: new Map<string, never>(), pending: 0 };

  const episodeCount = (entry: StoredEntry) =>
    entry.mediaType !== "tv"
      ? 0
      : Math.max(
          entry.watchedEpisodes.length,
          entry.status === "watched" ? (map.get(titleKey(entry))?.episodeCount ?? 0) : 0,
        );

  stats.pending = pending;
  if (has("movies")) stats.movies = watched.filter(e => e.mediaType === "movie").length;
  if (has("shows")) stats.shows = watched.filter(e => e.mediaType === "tv").length;
  if (has("episodes")) stats.episodes = seen.reduce((sum, e) => sum + episodeCount(e), 0);
  if (has("watchTime")) {
    stats.watchTime = seen.reduce((sum, e) => {
      const runtime = map.get(titleKey(e))?.runtime ?? 0;
      return sum + runtime * (e.mediaType === "tv" ? episodeCount(e) : 1);
    }, 0);
  }

  const ratings = entries.flatMap(e => (e.rating ? [e.rating] : []));
  if (has("averageRating") && ratings.length) {
    stats.averageRating = ratings.reduce((a, b) => a + b, 0) / ratings.length;
  }
  if (has("averageRating") || has("distribution")) stats.ratingCount = ratings.length;
  if (has("distribution") && ratings.length) {
    stats.distribution = Array.from(
      { length: 10 },
      (_, i) => ratings.filter(r => Math.ceil(r) === i + 1).length,
    );
  }

  const metas = seen.flatMap(e => map.get(titleKey(e)) ?? []);
  const top = (values: string[]) =>
    tally(values, v => v)
      .slice(0, TOP)
      .map(({ value, count }) => ({ label: value, count }));

  if (has("genres") && metas.length) {
    const names = await getGenreNames();
    stats.genres = top(metas.flatMap(m => m.genreIds.flatMap(id => names.get(id) ?? [])));
  }
  if (has("decades")) {
    stats.decades = top(metas.flatMap(m => (m.year ? [`${Math.floor(m.year / 10) * 10}s`] : [])));
  }
  if (has("languages")) {
    stats.languages = top(metas.flatMap(m => (m.language ? [m.language] : [])));
    stats.countries = top(metas.flatMap(m => m.countries));
  }

  const people = (key: "actors" | "directors") =>
    tally(
      metas.flatMap(m => m[key]),
      p => String(p.id),
    )
      .slice(0, TOP)
      .map(({ value, count }) => ({ id: value.id, label: value.name, count }));

  if (has("actors")) stats.actors = people("actors");
  if (has("directors")) stats.directors = people("directors");

  if (has("patterns")) {
    const now = new Date();
    stats.patterns = Array.from({ length: 12 }, (_, i) => {
      const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1))
        .toISOString()
        .slice(0, 7);
      const count = watched.filter(
        e => e.watchedAt && new Date(e.watchedAt).toISOString().startsWith(month),
      ).length;
      return { label: month, count };
    });
  }

  return stats;
}

export async function getTopGenres(entries: TitleKey[]) {
  const [{ map }, names] = await Promise.all([getTitleMeta(entries), getGenreNames()]);
  return tally(
    entries.flatMap(e => map.get(titleKey(e))?.genreIds.flatMap(id => names.get(id) ?? []) ?? []),
    v => v,
  )
    .slice(0, TOP)
    .map(({ value }) => value);
}
