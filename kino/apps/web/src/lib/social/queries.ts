import "server-only";

import { Types } from "mongoose";
import { Follow } from "@/lib/db/models/follow";
import { Mute } from "@/lib/db/models/mute";
import { User } from "@/lib/db/models/user";
import { WatchEntry } from "@/lib/db/models/watch-entry";
import {
  canViewConnections,
  getBlockedIds,
  getRelationships,
  privacyOf,
  visibleEntryFilter,
} from "./access";
import type {
  ConnectionList,
  PeopleSort,
  Person,
  PersonActivity,
  PrivacySettings,
  Relationship,
  StatVisibility,
  TitleRef,
} from "./constants";
import { protectEpisodes } from "./spoilers";
import { visibleWatchingNow, type StoredWatchingNow } from "./watching";

export const PEOPLE_PAGE_SIZE = 24;

export type UserRecord = {
  _id: Types.ObjectId;
  username: string;
  name?: string | null;
  image?: string | null;
  bio?: string | null;
  privacy?: Partial<PrivacySettings> | null;
  favorites?: TitleRef[] | null;
  watchingNow?: StoredWatchingNow | null;
  statVisibility?: StatVisibility | null;
};

const USER_FIELDS = "username name image bio privacy favorites watchingNow statVisibility";

type Edge = { id: string; at: number };

async function followingEdges(userId: string, status: "active" | "pending"): Promise<Edge[]> {
  const follows = await Follow.find({ followerId: userId, status }).lean();
  return follows.map(f => ({
    id: String(f.followingId),
    at: new Date(f.acceptedAt ?? f.createdAt).getTime(),
  }));
}

async function followerEdges(userId: string, status: "active" | "pending"): Promise<Edge[]> {
  const follows = await Follow.find({ followingId: userId, status }).lean();
  return follows.map(f => ({
    id: String(f.followerId),
    at: new Date(f.acceptedAt ?? f.createdAt).getTime(),
  }));
}

async function friendEdges(userId: string): Promise<Edge[]> {
  const [following, followers] = await Promise.all([
    followingEdges(userId, "active"),
    followerEdges(userId, "active"),
  ]);
  const followerTimes = new Map(followers.map(e => [e.id, e.at]));
  return following
    .filter(e => followerTimes.has(e.id))
    .map(e => ({ id: e.id, at: Math.max(e.at, followerTimes.get(e.id)!) }));
}

async function mutualFriendEdges(viewerId: string, ownerId: string): Promise<Edge[]> {
  const [mine, theirs] = await Promise.all([friendEdges(viewerId), friendEdges(ownerId)]);
  const theirIds = new Set(theirs.map(e => e.id));
  return mine.filter(e => theirIds.has(e.id));
}

function edgesFor(
  list: Exclude<ConnectionList, "search">,
  ownerId: string,
  viewerId: string,
): Promise<Edge[]> {
  switch (list) {
    case "friends":
      return friendEdges(ownerId);
    case "following":
      return followingEdges(ownerId, "active");
    case "followers":
      return followerEdges(ownerId, "active");
    case "incoming":
      return followerEdges(ownerId, "pending");
    case "outgoing":
      return followingEdges(ownerId, "pending");
    case "mutual":
      return mutualFriendEdges(viewerId, ownerId);
  }
}

export async function getConnectionCounts(userId: string) {
  const [following, followers, friends] = await Promise.all([
    Follow.countDocuments({ followerId: userId, status: "active" }),
    Follow.countDocuments({ followingId: userId, status: "active" }),
    friendEdges(userId),
  ]);
  return { following, followers, friends: friends.length };
}

export async function getMutualFriendCount(viewerId: string, ownerId: string) {
  const [edges, blocked] = await Promise.all([
    mutualFriendEdges(viewerId, ownerId),
    getBlockedIds(viewerId),
  ]);
  return edges.filter(e => !blocked.has(e.id)).length;
}

async function getActivity(
  viewerId: string,
  user: UserRecord,
  relationship: Relationship,
  privacy: PrivacySettings,
): Promise<PersonActivity | null> {
  const ownerId = user._id;
  const watching = visibleWatchingNow(user.watchingNow, relationship, privacy);
  if (watching) {
    return {
      kind: "watching",
      title: watching.title,
      href: `/${watching.mediaType}/${watching.tmdbId}`,
    };
  }

  const progressFilter = visibleEntryFilter(relationship, privacy, "progress");
  if (progressFilter) {
    const entry = await WatchEntry.findOne({ userId: ownerId, ...progressFilter })
      .sort({ updatedAt: -1 })
      .lean();
    const latest = [...(entry?.watchedEpisodes ?? [])]
      .sort(
        (a: { season: number; episode: number }, b: { season: number; episode: number }) =>
          b.season - a.season || b.episode - a.episode,
      )
      .at(0);
    if (entry && latest) {
      const [progress] = await protectEpisodes(
        [{ tmdbId: entry.tmdbId as number, season: latest.season, episode: latest.episode }],
        viewerId,
        relationship.isSelf,
      );
      return {
        kind: "progress",
        title: entry.title,
        href: `/tv/${entry.tmdbId}`,
        season: progress.season,
        episode: progress.episode,
        episodeHidden: progress.episodeHidden,
      };
    }
  }

  const historyFilter = visibleEntryFilter(relationship, privacy, "history");
  if (!historyFilter) return null;

  const entry = await WatchEntry.findOne({ userId: ownerId, ...historyFilter })
    .sort({ watchedAt: -1 })
    .lean();
  if (!entry) return null;

  return { kind: "history", title: entry.title, href: `/${entry.mediaType}/${entry.tmdbId}` };
}

async function toPeople(
  users: UserRecord[],
  viewerId: string,
  withActivity: boolean,
): Promise<Person[]> {
  const ids = users.map(u => String(u._id));
  const [mutes, blocked, viewerFriends] = await Promise.all([
    Mute.find({ muterId: viewerId }).lean(),
    getBlockedIds(viewerId),
    friendEdges(viewerId),
  ]);
  const relationships = await getRelationships(
    viewerId,
    ids,
    new Set(mutes.map(m => String(m.mutedId))),
  );
  const friendIds = viewerFriends.map(e => e.id).filter(id => !blocked.has(id));

  return Promise.all(
    users.map(async user => {
      const id = String(user._id);
      const relationship = relationships.get(id)!;
      const privacy = privacyOf(user);

      let mutualCount = 0;
      if (!relationship.isSelf && friendIds.length && canViewConnections(relationship, privacy)) {
        const [following, followers] = await Promise.all([
          Follow.find({ followerId: id, followingId: { $in: friendIds }, status: "active" }).lean(),
          Follow.find({ followingId: id, followerId: { $in: friendIds }, status: "active" }).lean(),
        ]);
        const followingIds = new Set(following.map(f => String(f.followingId)));
        mutualCount = followers.filter(f => followingIds.has(String(f.followerId))).length;
      }

      return {
        id,
        username: user.username,
        name: user.name || user.username,
        image: user.image ?? null,
        isPrivate: privacy.isPrivate,
        relationship,
        mutualCount,
        activity:
          withActivity && !relationship.muted && !relationship.isSelf
            ? await getActivity(viewerId, user, relationship, privacy)
            : null,
      };
    }),
  );
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function searchFilter(query: string) {
  const regex = { $regex: escapeRegex(query), $options: "i" };
  return [{ username: regex }, { name: regex }];
}

function rank(user: UserRecord, query: string) {
  if (user.username === query) return 0;
  if (user.username.startsWith(query)) return 1;
  if (user.username.includes(query)) return 2;
  return 3;
}

export async function searchUsers(viewerId: string, rawQuery: string, limit: number) {
  const query = rawQuery.trim().replace(/^@/, "").toLowerCase();
  if (!query) return { people: [], hasMore: false };

  const [blocked, following] = await Promise.all([
    getBlockedIds(viewerId),
    followingEdges(viewerId, "active"),
  ]);
  const followedIds = following.map(e => new Types.ObjectId(e.id));

  const matches = await User.find({
    _id: { $nin: [viewerId, ...blocked].map(id => new Types.ObjectId(id)) },
    $and: [
      { $or: searchFilter(query) },
      {
        $or: [
          { "privacy.discoverability": { $in: ["public", null] } },
          { "privacy.discoverability": "followers", _id: { $in: followedIds } },
        ],
      },
    ],
  })
    .select("username name")
    .limit(200)
    .lean<UserRecord[]>();

  const exact = matches.find(u => u.username === query)
    ? []
    : await User.find({
        username: query,
        _id: { $nin: [viewerId, ...blocked].map(id => new Types.ObjectId(id)) },
        "privacy.discoverability": { $ne: "private" },
      })
        .select("username name privacy")
        .lean<UserRecord[]>();

  const visibleExact = exact.filter(
    u => u.privacy?.discoverability !== "followers" || following.some(e => e.id === String(u._id)),
  );

  const ordered = [...visibleExact, ...matches].sort(
    (a, b) => rank(a, query) - rank(b, query) || a.username.localeCompare(b.username),
  );
  const pageIds = ordered.slice(0, limit).map(u => u._id);
  const users = await User.find({ _id: { $in: pageIds } })
    .select(USER_FIELDS)
    .lean<UserRecord[]>();
  const byId = new Map(users.map(u => [String(u._id), u]));

  return {
    people: await toPeople(
      pageIds.map(id => byId.get(String(id))!).filter(Boolean),
      viewerId,
      false,
    ),
    hasMore: ordered.length > limit,
  };
}

export async function listConnectionPeople(options: {
  viewerId: string;
  ownerId: string;
  list: Exclude<ConnectionList, "search">;
  query: string;
  sort: PeopleSort;
  limit: number;
}) {
  const { viewerId, ownerId, list, query, sort, limit } = options;

  const [edges, blocked] = await Promise.all([
    edgesFor(list, ownerId, viewerId),
    getBlockedIds(viewerId),
  ]);
  const visible = edges.filter(e => !blocked.has(e.id)).sort((a, b) => b.at - a.at);

  const filter: Record<string, unknown> = {
    _id: { $in: visible.map(e => new Types.ObjectId(e.id)) },
  };
  const term = query.trim().replace(/^@/, "");
  if (term) filter.$or = searchFilter(term);

  const users = await User.find(filter).select(USER_FIELDS).lean<UserRecord[]>();

  if (sort === "recent") {
    const order = new Map(visible.map((e, i) => [e.id, i]));
    users.sort((a, b) => order.get(String(a._id))! - order.get(String(b._id))!);
  } else if (sort === "name") {
    users.sort((a, b) => (a.name || a.username).localeCompare(b.name || b.username));
  } else {
    users.sort((a, b) => a.username.localeCompare(b.username));
  }

  return {
    people: await toPeople(users.slice(0, limit), viewerId, ownerId === viewerId),
    hasMore: users.length > limit,
  };
}

export async function findUserByUsername(username: string) {
  return User.findOne({ username: username.toLowerCase() }).select(USER_FIELDS).lean<UserRecord>();
}
