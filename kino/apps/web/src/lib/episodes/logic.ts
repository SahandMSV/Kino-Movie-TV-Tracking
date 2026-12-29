import type { TvEpisode, TvSeasonDetail, TvSeasonSummary } from "@/lib/tmdb/details";

export const RANGE_FULL_MAX = 30;
export const RANGE_SIZE = 25;

export type EpisodeRef = { season: number; episode: number };
export type EpisodeRange = { start: number; end: number; index: number };

export function epKey(season: number, episode: number) {
  return `${season}:${episode}`;
}

export function parseKey(key: string): EpisodeRef {
  const [season, episode] = key.split(":").map(Number);
  return { season, episode };
}

function position({ season, episode }: EpisodeRef) {
  return season * 100_000 + episode;
}

export function formatAirDate(value: string | null | undefined): string | null {
  return value ? value.slice(0, 10) : null;
}

export function isAired(airDate: string | null | undefined, now = new Date()): boolean {
  if (!airDate) return false;
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return airDate.slice(0, 10) <= `${now.getFullYear()}-${month}-${day}`;
}

export function ratingColor(value: number): string {
  if (value >= 9) return "text-violet-600 dark:text-violet-400";
  if (value >= 8) return "text-blue-600 dark:text-blue-400";
  if (value >= 7) return "text-muted-foreground";
  return "text-red-500/80 dark:text-red-400/80";
}

export function regularSeasonsOf(seasons: TvSeasonSummary[]) {
  return seasons.filter(s => s.season_number > 0).sort((a, b) => a.season_number - b.season_number);
}

export function countWatched(watched: ReadonlySet<string>, season: number) {
  let count = 0;
  for (const key of watched) {
    if (key.startsWith(`${season}:`)) count += 1;
  }
  return count;
}

export function isSeasonFull(watched: ReadonlySet<string>, season: TvSeasonSummary) {
  const total = season.episode_count ?? 0;
  return total > 0 && countWatched(watched, season.season_number) >= total;
}

export function pickInProgressSeason(
  seasons: TvSeasonSummary[],
  watched: ReadonlySet<string>,
  completed: boolean,
): number | null {
  const regular = regularSeasonsOf(seasons);
  if (!regular.length) return seasons.some(s => s.season_number === 0) ? 0 : null;
  if (completed) return regular[0].season_number;

  let latest = -1;
  regular.forEach((season, index) => {
    if (countWatched(watched, season.season_number) > 0) latest = index;
  });

  const open =
    regular.slice(Math.max(latest, 0)).find(s => !isSeasonFull(watched, s)) ??
    regular.find(s => !isSeasonFull(watched, s));

  return (open ?? regular[regular.length - 1]).season_number;
}

export function buildRanges(total: number): EpisodeRange[] {
  if (total <= 0) return [];
  if (total <= RANGE_FULL_MAX) return [{ start: 0, end: total - 1, index: 0 }];
  return Array.from({ length: Math.ceil(total / RANGE_SIZE) }, (_, index) => ({
    start: index * RANGE_SIZE,
    end: Math.min((index + 1) * RANGE_SIZE, total) - 1,
    index,
  }));
}

export function pickRange(
  episodes: TvEpisode[],
  season: number,
  watched: ReadonlySet<string>,
): number {
  if (episodes.every(e => watched.has(epKey(season, e.episode_number)))) return 0;

  let target = -1;
  let latestAired = 0;
  episodes.forEach((ep, index) => {
    if (!isAired(ep.air_date)) return;
    latestAired = index;
    if (target < 0 && !watched.has(epKey(season, ep.episode_number))) target = index;
  });

  const wanted = target >= 0 ? target : latestAired;
  return buildRanges(episodes.length).find(r => wanted >= r.start && wanted <= r.end)?.index ?? 0;
}

export function findNextEpisode(
  seasons: TvSeasonSummary[],
  cache: Record<number, TvSeasonDetail>,
  watched: ReadonlySet<string>,
): EpisodeRef | null {
  const regular = regularSeasonsOf(seasons);

  let latest = 0;
  for (const key of watched) {
    const ref = parseKey(key);
    if (ref.season > 0) latest = Math.max(latest, position(ref));
  }

  const firstUnwatchedAfter = (min: number): EpisodeRef | "unknown" | null => {
    for (const season of regular) {
      const number = season.season_number;
      if (position({ season: number + 1, episode: 0 }) <= min) continue;
      const detail = cache[number];
      if (!detail) {
        if (isSeasonFull(watched, season)) continue;
        return "unknown";
      }
      const found = detail.episodes.find(
        ep =>
          position({ season: number, episode: ep.episode_number }) > min &&
          isAired(ep.air_date) &&
          !watched.has(epKey(number, ep.episode_number)),
      );
      if (found) return { season: number, episode: found.episode_number };
    }
    return null;
  };

  const after = firstUnwatchedAfter(latest);
  if (after === "unknown") return null;
  if (after) return after;
  const earliest = firstUnwatchedAfter(0);
  return earliest === "unknown" ? null : earliest;
}
