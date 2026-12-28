import "server-only";

import { List, type ListDocument } from "@/lib/db/models/list";
import { Review } from "@/lib/db/models/review";
import { WatchEntry } from "@/lib/db/models/watch-entry";
import { allowedVisibilities, visibleEntryFilter } from "./access";
import { protectEpisodes } from "./spoilers";
import type {
  ActivityItem,
  ListSummary,
  MediaType,
  TitleRef,
  Visibility,
  WatchedItem,
  WatchedSort,
  WatchedType,
} from "./constants";
import type { ProfileContext } from "./profile";

export type StoredEntry = {
  _id: { toString(): string };
  tmdbId: number;
  mediaType: MediaType;
  status: "plan_to_watch" | "watched" | "dropped";
  title: string;
  posterPath?: string | null;
  watchedAt?: Date | null;
  ratedAt?: Date | null;
  updatedAt: Date;
  rating?: number | null;
  visibility?: Visibility | null;
  watchedEpisodes: { season: number; episode: number; watchedAt?: Date | null }[];
};

export function titleRef(source: TitleRef): TitleRef {
  return {
    tmdbId: source.tmdbId,
    mediaType: source.mediaType,
    title: source.title,
    posterPath: source.posterPath ?? null,
  };
}

function hrefFor({ mediaType, tmdbId }: TitleRef) {
  return `/${mediaType}/${tmdbId}`;
}

export async function findVisibleEntries(
  context: ProfileContext,
  kind: "history" | "progress" | "watchlist",
  limit = 2000,
): Promise<StoredEntry[]> {
  const filter = visibleEntryFilter(context.profile.relationship, context.privacy, kind);
  if (!filter) return [];

  const entries = await WatchEntry.find({ userId: context.profile.id, ...filter })
    .sort(kind === "history" ? { watchedAt: -1 } : { updatedAt: -1 })
    .limit(limit)
    .lean<StoredEntry[]>();

  return entries.map(withEpisodes);
}

export function withEpisodes(entry: StoredEntry): StoredEntry {
  return { ...entry, watchedEpisodes: entry.watchedEpisodes ?? [] };
}

function visibleDocumentFilter(context: ProfileContext, resource: "history" | "reviews" | "lists") {
  const { relationship } = context.profile;
  const allowed = allowedVisibilities(relationship, context.privacy.isPrivate);
  const byDefault = allowed.includes(context.privacy[resource]);

  return {
    userId: context.profile.id,
    ...(byDefault
      ? { $or: [{ visibility: null }, { visibility: { $in: allowed } }] }
      : { visibility: { $in: allowed } }),
  };
}

export function toListSummary(
  list: ListDocument & { _id: { toString(): string } },
  owner: { username: string; name: string },
): ListSummary {
  return {
    id: list._id.toString(),
    name: list.name,
    description: list.description ?? null,
    count: list.items.length,
    featured: list.featured,
    posters: list.items.slice(0, 4).map(item => item.posterPath ?? null),
    owner,
  };
}

export async function getVisibleLists(context: ProfileContext): Promise<ListSummary[]> {
  const lists = await List.find(visibleDocumentFilter(context, "lists"))
    .sort({ updatedAt: -1 })
    .lean();
  const { username, name } = context.profile;
  return lists.map(list => toListSummary(list, { username, name }));
}

export async function getCurrentlyWatching(context: ProfileContext): Promise<WatchedItem[]> {
  const entries = await findVisibleEntries(context, "progress", 12);

  const items = entries.map(entry => {
    const latest = [...entry.watchedEpisodes].sort(
      (a, b) => b.season - a.season || b.episode - a.episode,
    )[0];
    return {
      ...titleRef(entry as TitleRef),
      key: entry._id.toString(),
      at: new Date(entry.updatedAt).toISOString(),
      rating: null,
      season: latest?.season ?? null,
      episode: latest?.episode ?? null,
    };
  });

  return protectEpisodes(items, context.viewerId, context.profile.relationship.isSelf);
}

function episodeEvents(entries: StoredEntry[]): ActivityItem[] {
  return entries.flatMap(entry => {
    const days = new Map<string, StoredEntry["watchedEpisodes"]>();
    for (const episode of entry.watchedEpisodes) {
      if (!episode.watchedAt) continue;
      const day = new Date(episode.watchedAt).toISOString().slice(0, 10);
      days.set(day, [...(days.get(day) ?? []), episode]);
    }

    return [...days.entries()].map(([day, episodes]) => {
      const last = [...episodes].sort((a, b) => b.season - a.season || b.episode - a.episode)[0];
      const at = Math.max(...episodes.map(e => new Date(e.watchedAt!).getTime()));
      return {
        ...titleRef(entry as TitleRef),
        key: `episodes:${entry._id.toString()}:${day}`,
        type: "episodes" as const,
        at: new Date(at).toISOString(),
        href: hrefFor(entry as TitleRef),
        rating: null,
        count: episodes.length,
        season: last.season,
        episode: last.episode,
        excerpt: null,
        spoiler: false,
        episodeHidden: false,
      };
    });
  });
}

export function toExcerpt(body: string) {
  return body.length > 240 ? `${body.slice(0, 240)}…` : body;
}

export async function getProfileActivity(
  context: ProfileContext,
  limit: number,
): Promise<{ items: ActivityItem[]; hasMore: boolean }> {
  const { relationship } = context.profile;
  const take = limit + 1;

  const [history, progress, rated, reviews, lists] = await Promise.all([
    findVisibleEntries(context, "history", take),
    findVisibleEntries(context, "progress", take),
    visibleEntryFilter(relationship, context.privacy, "history")
      ? WatchEntry.find({
          ...visibleDocumentFilter(context, "history"),
          status: "plan_to_watch",
          rating: { $ne: null },
          ratedAt: { $ne: null },
        })
          .sort({ ratedAt: -1 })
          .limit(take)
          .lean<StoredEntry[]>()
      : Promise.resolve([] as StoredEntry[]),
    Review.find(visibleDocumentFilter(context, "reviews"))
      .sort({ createdAt: -1 })
      .limit(take)
      .lean(),
    List.find(visibleDocumentFilter(context, "lists")).sort({ createdAt: -1 }).limit(take).lean(),
  ]);

  const base = {
    count: 1,
    season: null,
    episode: null,
    excerpt: null,
    spoiler: false,
    episodeHidden: false,
  };

  const items: ActivityItem[] = [
    ...history
      .filter(entry => entry.watchedAt)
      .map(entry => ({
        ...base,
        ...titleRef(entry as TitleRef),
        key: `history:${entry._id.toString()}`,
        type: entry.mediaType === "tv" ? ("completed" as const) : ("watched" as const),
        at: new Date(entry.watchedAt!).toISOString(),
        href: hrefFor(entry as TitleRef),
        rating: entry.rating ?? null,
      })),
    ...episodeEvents([...history, ...progress]),
    ...rated.map(entry => ({
      ...base,
      ...titleRef(entry as TitleRef),
      key: `rated:${entry._id.toString()}`,
      type: "rated" as const,
      at: new Date(entry.ratedAt!).toISOString(),
      href: hrefFor(entry as TitleRef),
      rating: entry.rating ?? null,
    })),
    ...reviews.map(review => ({
      ...base,
      ...titleRef(review),
      key: `review:${review._id.toString()}`,
      type: "review" as const,
      at: new Date(review.createdAt).toISOString(),
      href: hrefFor(review),
      rating: null,
      excerpt: toExcerpt(review.body),
      spoiler: !relationship.isSelf && !!review.spoiler,
    })),
    ...lists.map(list => ({
      ...base,
      tmdbId: 0,
      mediaType: "movie" as const,
      title: list.name,
      posterPath: list.items[0]?.posterPath ?? null,
      key: `list:${list._id.toString()}`,
      type: "list" as const,
      at: new Date(list.createdAt).toISOString(),
      href: `/lists/${list._id.toString()}`,
      rating: null,
      count: list.items.length,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return {
    items: await protectEpisodes(items.slice(0, limit), context.viewerId, relationship.isSelf),
    hasMore: items.length > limit,
  };
}

export async function getWatchedItems(
  context: ProfileContext,
  options: { type: WatchedType; sort: WatchedSort; query: string; limit: number },
): Promise<{ items: WatchedItem[]; hasMore: boolean; total: number }> {
  const { type, sort, query, limit } = options;
  const history = await findVisibleEntries(context, "history");
  let items: WatchedItem[];

  if (type === "episodes") {
    const progress = await findVisibleEntries(context, "progress");
    items = [...history, ...progress].flatMap(entry =>
      entry.watchedEpisodes.map(e => ({
        ...titleRef(entry as TitleRef),
        key: `${entry._id.toString()}:${e.season}:${e.episode}`,
        at: e.watchedAt ? new Date(e.watchedAt).toISOString() : null,
        rating: null,
        season: e.season,
        episode: e.episode,
      })),
    );
  } else {
    items = history
      .filter(entry => type === "all" || entry.mediaType === type)
      .map(entry => ({
        ...titleRef(entry as TitleRef),
        key: entry._id.toString(),
        at: entry.watchedAt ? new Date(entry.watchedAt).toISOString() : null,
        rating: entry.rating ?? null,
        season: null,
        episode: null,
      }));
  }

  const term = query.trim().toLowerCase();
  if (term) items = items.filter(item => item.title.toLowerCase().includes(term));

  const recent = (a: WatchedItem, b: WatchedItem) =>
    (b.at ?? "").localeCompare(a.at ?? "") ||
    (b.season ?? 0) - (a.season ?? 0) ||
    (b.episode ?? 0) - (a.episode ?? 0);

  items.sort(
    sort === "title"
      ? (a, b) => a.title.localeCompare(b.title) || recent(a, b)
      : sort === "rating"
        ? (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || recent(a, b)
        : recent,
  );

  return {
    items: await protectEpisodes(
      items.slice(0, limit),
      context.viewerId,
      context.profile.relationship.isSelf,
    ),
    hasMore: items.length > limit,
    total: items.length,
  };
}
