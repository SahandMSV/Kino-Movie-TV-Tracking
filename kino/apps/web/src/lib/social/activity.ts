import "server-only";

import { Activity } from "@/lib/db/models/activity";
import type { ActivityType, MediaType } from "./constants";

type Title = { tmdbId: number; mediaType: MediaType };

type StoredEpisode = { season: number; episode: number; watchedAt?: Date | null };

function keyFor(type: ActivityType, { tmdbId, mediaType }: Title) {
  return `${type}:${mediaType}:${tmdbId}`;
}

async function safely(operation: () => Promise<unknown>) {
  try {
    await operation();
  } catch (err) {
    console.error("Activity error:", err);
  }
}

function upsert(actorId: string, type: ActivityType, title: Title, at: Date, bump: boolean) {
  const { tmdbId, mediaType } = title;
  return Activity.updateOne(
    { actorId, key: keyFor(type, title) },
    {
      $set: { type, tmdbId, mediaType, ...(bump ? { at } : {}) },
      ...(bump ? {} : { $setOnInsert: { at } }),
    },
    { upsert: true },
  );
}

function remove(actorId: string, types: ActivityType[], title: Title) {
  return Activity.deleteMany({ actorId, key: { $in: types.map(type => keyFor(type, title)) } });
}

export async function recordStatusActivity(
  actorId: string,
  entry: Title & { status: string; watchedAt: Date | null },
) {
  await safely(async () => {
    const type = entry.mediaType === "tv" ? "completed" : "watched";
    if (entry.status === "watched") {
      await upsert(actorId, type, entry, entry.watchedAt ?? new Date(), true);
    } else {
      await remove(actorId, [type], entry);
    }
  });
}

export async function recordRatingActivity(actorId: string, title: Title, rated: boolean) {
  await safely(async () => {
    if (rated) await upsert(actorId, "rated", title, new Date(), true);
    else await remove(actorId, ["rated"], title);
  });
}

export async function recordReviewActivity(actorId: string, title: Title) {
  await safely(async () => {
    await upsert(actorId, "review", title, new Date(), false);
  });
}

export async function removeReviewActivity(actorId: string, title: Title) {
  await safely(async () => {
    await remove(actorId, ["review"], title);
  });
}

export async function removeTitleActivity(actorId: string, title: Title) {
  await safely(async () => {
    await Promise.all([
      remove(actorId, ["watched", "completed", "rated"], title),
      Activity.deleteMany({
        actorId,
        type: "episodes",
        tmdbId: title.tmdbId,
        mediaType: title.mediaType,
      }),
    ]);
  });
}

export async function syncEpisodeActivity(
  actorId: string,
  tmdbId: number,
  watchedEpisodes: StoredEpisode[] | null | undefined,
) {
  await safely(async () => {
    const days = new Map<string, StoredEpisode[]>();
    for (const episode of watchedEpisodes ?? []) {
      if (!episode.watchedAt) continue;
      const day = new Date(episode.watchedAt).toISOString().slice(0, 10);
      days.set(day, [...(days.get(day) ?? []), episode]);
    }

    const prefix = keyFor("episodes", { tmdbId, mediaType: "tv" });
    const operations = [...days.entries()].map(([day, episodes]) => ({
      updateOne: {
        filter: { actorId, key: `${prefix}:${day}` },
        update: {
          $set: {
            type: "episodes" as const,
            tmdbId,
            mediaType: "tv" as const,
            episodes: episodes.map(({ season, episode }) => ({ season, episode })),
            at: new Date(Math.max(...episodes.map(e => new Date(e.watchedAt!).getTime()))),
          },
        },
        upsert: true,
      },
    }));

    await Activity.deleteMany({
      actorId,
      type: "episodes",
      tmdbId,
      key: { $nin: [...days.keys()].map(day => `${prefix}:${day}`) },
    });
    if (operations.length) await Activity.bulkWrite(operations);
  });
}

export async function recordListActivity(actorId: string, listId: string) {
  await safely(async () => {
    await Activity.updateOne(
      { actorId, key: `list:${listId}` },
      { $set: { type: "list", listId }, $setOnInsert: { at: new Date() } },
      { upsert: true },
    );
  });
}

export async function removeListActivity(actorId: string, listId: string) {
  await safely(async () => {
    await Activity.deleteOne({ actorId, key: `list:${listId}` });
  });
}
