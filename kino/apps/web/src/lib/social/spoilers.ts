import "server-only";

import { WatchEntry } from "@/lib/db/models/watch-entry";

type ViewerProgress = { completed: boolean; furthest: number; seen: Set<string> };

type Episodic = {
  tmdbId: number;
  season: number | null;
  episode: number | null;
  key?: string;
};

function position(season: number, episode: number) {
  return season * 100_000 + episode;
}

async function getViewerProgress(viewerId: string, tmdbIds: number[]) {
  const entries = await WatchEntry.find({
    userId: viewerId,
    mediaType: "tv",
    tmdbId: { $in: tmdbIds },
  })
    .select("tmdbId status watchedEpisodes")
    .lean();

  return new Map<number, ViewerProgress>(
    entries.map(entry => {
      const episodes: { season: number; episode: number }[] = entry.watchedEpisodes ?? [];
      return [
        entry.tmdbId as number,
        {
          completed: entry.status === "watched",
          furthest: Math.max(
            0,
            ...episodes.filter(e => e.season > 0).map(e => position(e.season, e.episode)),
          ),
          seen: new Set(episodes.map(e => `${e.season}:${e.episode}`)),
        },
      ];
    }),
  );
}

function hasReached(progress: ViewerProgress | undefined, season: number, episode: number) {
  if (!progress) return false;
  if (progress.completed || progress.seen.has(`${season}:${episode}`)) return true;
  return season > 0 && position(season, episode) <= progress.furthest;
}

export async function protectEpisodes<T extends Episodic>(
  items: T[],
  viewerId: string | null,
  isOwner: boolean,
): Promise<(T & { episodeHidden: boolean })[]> {
  const ids = [...new Set(items.filter(i => i.season !== null).map(i => i.tmdbId))];
  const progress =
    !isOwner && viewerId && ids.length
      ? await getViewerProgress(viewerId, ids)
      : new Map<number, ViewerProgress>();

  return items.map((item, index) => {
    const hidden =
      !isOwner &&
      item.season !== null &&
      item.episode !== null &&
      !hasReached(progress.get(item.tmdbId), item.season, item.episode);

    if (!hidden) return { ...item, episodeHidden: false };

    return {
      ...item,
      ...(item.key ? { key: `hidden:${item.tmdbId}:${index}` } : {}),
      season: null,
      episode: null,
      episodeHidden: true,
    };
  });
}
