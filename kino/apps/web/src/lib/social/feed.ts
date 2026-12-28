import "server-only";

import { Types } from "mongoose";
import { Activity, type ActivityDocument } from "@/lib/db/models/activity";
import { Follow } from "@/lib/db/models/follow";
import { List, type ListDocument } from "@/lib/db/models/list";
import { Mute } from "@/lib/db/models/mute";
import { Review, type ReviewDocument } from "@/lib/db/models/review";
import { User } from "@/lib/db/models/user";
import { WatchEntry } from "@/lib/db/models/watch-entry";
import { canView, emptyRelationship, getBlockedIds, privacyOf } from "./access";
import {
  ACTIVITY_TYPES,
  FEED_FILTER_TYPES,
  type ActivityType,
  type FeedFilter,
  type FeedItem,
  type PrivacySettings,
  type Relationship,
} from "./constants";
import { toExcerpt, withEpisodes, type StoredEntry } from "./content";
import type { UserRecord } from "./queries";
import { protectEpisodes } from "./spoilers";

const BATCH_SIZE = 100;
const MAX_BATCHES = 10;
const DAY = 1000 * 60 * 60 * 24;

type Stored<T> = T & { _id: Types.ObjectId };

type Actor = { profile: FeedItem["actor"]; privacy: PrivacySettings };

type Candidate = Omit<FeedItem, "canSave">;

type Resources = {
  entries: Map<string, StoredEntry>;
  reviews: Map<string, Stored<ReviewDocument>>;
  lists: Map<string, Stored<ListDocument>>;
};

const followerView: Relationship = { ...emptyRelationship(), following: "active" };

function resourceKey(userId: unknown, mediaType: unknown, tmdbId: unknown) {
  return `${userId}:${mediaType}:${tmdbId}`;
}

async function loadResources(events: Stored<ActivityDocument>[]): Promise<Resources> {
  const titles = new Map(
    events
      .filter(e => e.tmdbId !== null)
      .map(e => [
        resourceKey(e.actorId, e.mediaType, e.tmdbId),
        { userId: e.actorId, mediaType: e.mediaType!, tmdbId: e.tmdbId! },
      ]),
  );
  const filters = [...titles.values()];
  const listIds = events.flatMap(e => (e.listId ? [e.listId] : []));

  const [entries, reviews, lists] = await Promise.all([
    filters.length
      ? WatchEntry.find({ $or: filters }).lean<(StoredEntry & { userId: Types.ObjectId })[]>()
      : [],
    filters.length ? Review.find({ $or: filters }).lean() : [],
    listIds.length ? List.find({ _id: { $in: listIds } }).lean() : [],
  ]);

  return {
    entries: new Map(
      entries.map(e => [resourceKey(e.userId, e.mediaType, e.tmdbId), withEpisodes(e)]),
    ),
    reviews: new Map(reviews.map(r => [resourceKey(r.userId, r.mediaType, r.tmdbId), r])),
    lists: new Map(lists.map(l => [String(l._id), l])),
  };
}

function toItem(
  event: Stored<ActivityDocument>,
  actor: Actor,
  resources: Resources,
): Candidate | null {
  const { privacy, profile } = actor;
  const base = {
    key: String(event._id),
    type: event.type,
    at: new Date(event.at).toISOString(),
    actor: profile,
    rating: null,
    count: 1,
    season: null,
    episode: null,
    excerpt: null,
    spoiler: false,
    episodeHidden: false,
  };

  if (event.type === "list") {
    const list = resources.lists.get(String(event.listId));
    if (!list?.items.length || !canView(followerView, privacy, "lists", list.visibility)) {
      return null;
    }
    return {
      ...base,
      tmdbId: 0,
      mediaType: "movie",
      title: list.name,
      posterPath: list.items[0]?.posterPath ?? null,
      href: `/lists/${String(list._id)}`,
      count: list.items.length,
      excerpt: list.description ? toExcerpt(list.description) : null,
    };
  }

  const key = resourceKey(event.actorId, event.mediaType, event.tmdbId);
  const entry = resources.entries.get(key);
  const historyVisible =
    !!entry && canView(followerView, privacy, "history", entry.visibility ?? null);
  const rating = historyVisible && entry.status !== "dropped" ? (entry.rating ?? null) : null;
  const href = `/${event.mediaType}/${event.tmdbId}`;

  if (event.type === "review") {
    const review = resources.reviews.get(key);
    if (!review || !canView(followerView, privacy, "reviews", review.visibility)) return null;
    return {
      ...base,
      tmdbId: review.tmdbId,
      mediaType: review.mediaType,
      title: review.title,
      posterPath: review.posterPath ?? null,
      href,
      rating,
      excerpt: toExcerpt(review.body),
      spoiler: !!review.spoiler,
    };
  }

  if (!entry || entry.status === "dropped") return null;

  const titled = {
    ...base,
    tmdbId: entry.tmdbId,
    mediaType: entry.mediaType,
    title: entry.title,
    posterPath: entry.posterPath ?? null,
    href,
  };

  if (event.type === "rated") {
    return rating === null ? null : { ...titled, rating };
  }

  if (event.type === "episodes") {
    const resource = entry.status === "watched" ? "history" : "progress";
    if (!canView(followerView, privacy, resource, entry.visibility ?? null)) return null;

    const current = new Set(entry.watchedEpisodes.map(e => `${e.season}:${e.episode}`));
    const episodes = event.episodes
      .filter(e => current.has(`${e.season}:${e.episode}`))
      .sort((a, b) => b.season - a.season || b.episode - a.episode);
    if (!episodes.length) return null;

    return {
      ...titled,
      count: episodes.length,
      season: episodes[0].season,
      episode: episodes[0].episode,
    };
  }

  if (entry.status !== "watched" || !historyVisible) return null;
  return { ...titled, rating };
}

function groupRepetitive(items: Candidate[]) {
  const finished = new Map<string, number[]>();
  const keyOf = (item: Candidate) => resourceKey(item.actor.id, item.mediaType, item.tmdbId);

  for (const item of items) {
    if (item.type !== "watched" && item.type !== "completed") continue;
    finished.set(keyOf(item), [...(finished.get(keyOf(item)) ?? []), Date.parse(item.at)]);
  }

  return items.filter(item => {
    if (item.type !== "rated" && item.type !== "episodes") return true;
    const times = finished.get(keyOf(item)) ?? [];
    return !times.some(time => Math.abs(time - Date.parse(item.at)) < DAY);
  });
}

export async function getFeed(viewerId: string, filter: FeedFilter, limit: number) {
  const [viewer, follows, mutes, blocked] = await Promise.all([
    User.findById(viewerId).select("feedHiddenTypes").lean(),
    Follow.find({ followerId: viewerId, status: "active" }).lean(),
    Mute.find({ muterId: viewerId }).lean(),
    getBlockedIds(viewerId),
  ]);

  const hiddenTypes: ActivityType[] = ACTIVITY_TYPES.filter(type =>
    (viewer?.feedHiddenTypes as string[] | undefined)?.includes(type),
  );
  const muted = new Set(mutes.map(m => String(m.mutedId)));
  const actorIds = follows
    .map(f => String(f.followingId))
    .filter(id => !muted.has(id) && !blocked.has(id));
  const types = FEED_FILTER_TYPES[filter].filter(type => !hiddenTypes.includes(type));
  const empty = { items: [] as FeedItem[], hasMore: false, hiddenTypes, following: follows.length };

  if (!actorIds.length || !types.length) return empty;

  const users = await User.find({ _id: { $in: actorIds } })
    .select("username name image privacy")
    .lean<UserRecord[]>();
  const actors = new Map<string, Actor>(
    users.map(user => {
      const id = String(user._id);
      return [
        id,
        {
          profile: {
            id,
            username: user.username,
            name: user.name || user.username,
            image: user.image ?? null,
          },
          privacy: privacyOf(user),
        },
      ];
    }),
  );

  const candidates: Candidate[] = [];
  let items: Candidate[] = [];
  let cursor: Stored<ActivityDocument> | null = null;
  let exhausted = false;

  for (let batch = 0; batch < MAX_BATCHES && !exhausted && items.length <= limit; batch++) {
    const events: Stored<ActivityDocument>[] = await Activity.find({
      actorId: { $in: actorIds },
      type: { $in: types },
      ...(cursor
        ? { $or: [{ at: { $lt: cursor.at } }, { at: cursor.at, _id: { $lt: cursor._id } }] }
        : {}),
    })
      .sort({ at: -1, _id: -1 })
      .limit(BATCH_SIZE)
      .lean<Stored<ActivityDocument>[]>();

    exhausted = events.length < BATCH_SIZE;
    if (!events.length) break;
    cursor = events[events.length - 1];

    const resources = await loadResources(events);
    for (const event of events) {
      const actor = actors.get(String(event.actorId));
      const item = actor ? toItem(event, actor, resources) : null;
      if (item) candidates.push(item);
    }
    items = groupRepetitive(candidates);
  }

  const page = items.slice(0, limit);
  const [protectedPage, saved] = await Promise.all([
    protectEpisodes(page, viewerId, false),
    WatchEntry.find({ userId: viewerId, tmdbId: { $in: page.map(i => i.tmdbId) } })
      .select("tmdbId mediaType")
      .lean(),
  ]);
  const savedKeys = new Set(saved.map(e => `${e.mediaType}:${e.tmdbId}`));

  return {
    ...empty,
    items: protectedPage.map(item => ({
      ...item,
      canSave: item.type !== "list" && !savedKeys.has(`${item.mediaType}:${item.tmdbId}`),
    })),
    hasMore: items.length > limit,
  };
}
