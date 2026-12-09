import type { TvSeasonSummary } from "@/lib/tmdb/details";

/**
 * Maps each regular season number to the count of episodes that aired in all
 * earlier regular seasons. Absolute number = offset[season] + episode_number.
 * Specials (season 0) are intentionally not part of absolute numbering.
 */
export function buildAbsoluteOffsets(seasons: TvSeasonSummary[]): Record<number, number> {
  const sorted = [...seasons]
    .filter(s => s.season_number > 0)
    .sort((a, b) => a.season_number - b.season_number);

  const offsets: Record<number, number> = {};
  let running = 0;
  for (const season of sorted) {
    offsets[season.season_number] = running;
    running += season.episode_count ?? 0;
  }
  return offsets;
}

export function displayEpisodeNumber(
  season: number,
  episode: number,
  offsets: Record<number, number>,
  absolute: boolean,
): number {
  if (!absolute || season <= 0) return episode;
  return (offsets[season] ?? 0) + episode;
}
