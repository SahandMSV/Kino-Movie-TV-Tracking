import "server-only";

import { Types } from "mongoose";
import { Block } from "@/lib/db/models/block";
import { Follow } from "@/lib/db/models/follow";
import {
  DEFAULT_PRIVACY,
  VISIBILITIES,
  type PrivacyResource,
  type PrivacySettings,
  type Relationship,
  type Visibility,
} from "./constants";

export type EntryKind = "history" | "progress" | "watchlist";

export function privacyOf(user: { privacy?: Partial<PrivacySettings> | null }): PrivacySettings {
  return { ...DEFAULT_PRIVACY, ...user.privacy };
}

export function allowedVisibilities(relationship: Relationship, isPrivate: boolean): Visibility[] {
  if (relationship.isSelf) return [...VISIBILITIES];
  if (relationship.following === "active") return ["public", "followers"];
  return isPrivate ? [] : ["public"];
}

export function canView(
  relationship: Relationship,
  privacy: PrivacySettings,
  resource: PrivacyResource,
  override?: Visibility | null,
): boolean {
  return allowedVisibilities(relationship, privacy.isPrivate).includes(
    override ?? privacy[resource],
  );
}

export function canViewConnections(relationship: Relationship, privacy: PrivacySettings) {
  return relationship.isSelf || !privacy.isPrivate || relationship.following === "active";
}

export function visibleEntryFilter(
  relationship: Relationship,
  privacy: PrivacySettings,
  kind: EntryKind,
): Record<string, unknown> | null {
  const allowed = allowedVisibilities(relationship, privacy.isPrivate);
  if (!allowed.length) return null;

  const shape: Record<EntryKind, Record<string, unknown>> = {
    history: { status: "watched" },
    progress: {
      mediaType: "tv",
      status: "plan_to_watch",
      "watchedEpisodes.0": { $exists: true },
    },
    watchlist: { status: "plan_to_watch", "watchedEpisodes.0": { $exists: false } },
  };

  const visibility = allowed.includes(privacy[kind])
    ? { $or: [{ visibility: null }, { visibility: { $in: allowed } }] }
    : { visibility: { $in: allowed } };

  return { ...shape[kind], ...visibility };
}

export function reverseRelationship(relationship: Relationship): Relationship {
  return {
    ...emptyRelationship(relationship.isSelf),
    following: relationship.followsYou ? "active" : "none",
    followsYou: relationship.following === "active",
  };
}

export function canDiscover(relationship: Relationship, privacy: PrivacySettings) {
  return (
    relationship.isSelf ||
    privacy.discoverability === "public" ||
    (privacy.discoverability === "followers" && relationship.following === "active")
  );
}

export async function getBlockedIds(userId: string): Promise<Set<string>> {
  const blocks = await Block.find({ $or: [{ blockerId: userId }, { blockedId: userId }] }).lean();
  return new Set(
    blocks.map(b => String(String(b.blockerId) === userId ? b.blockedId : b.blockerId)),
  );
}

export async function isBlockedBetween(a: string, b: string): Promise<boolean> {
  const block = await Block.exists({
    $or: [
      { blockerId: a, blockedId: b },
      { blockerId: b, blockedId: a },
    ],
  });
  return !!block;
}

export function emptyRelationship(isSelf = false): Relationship {
  return {
    isSelf,
    following: "none",
    followsYou: false,
    requestedYou: false,
    muted: false,
  };
}

export async function getRelationships(
  viewerId: string | null,
  targetIds: string[],
  mutedIds: Set<string> = new Set(),
): Promise<Map<string, Relationship>> {
  const map = new Map(
    targetIds.map(id => [id, { ...emptyRelationship(id === viewerId), muted: mutedIds.has(id) }]),
  );
  if (!viewerId || !targetIds.length) return map;

  const ids = targetIds.map(id => new Types.ObjectId(id));
  const [outgoing, incoming] = await Promise.all([
    Follow.find({ followerId: viewerId, followingId: { $in: ids } }).lean(),
    Follow.find({ followingId: viewerId, followerId: { $in: ids } }).lean(),
  ]);

  for (const follow of outgoing) {
    const relationship = map.get(String(follow.followingId));
    if (relationship) {
      relationship.following = follow.status === "active" ? "active" : "requested";
    }
  }
  for (const follow of incoming) {
    const relationship = map.get(String(follow.followerId));
    if (!relationship) continue;
    if (follow.status === "active") relationship.followsYou = true;
    else relationship.requestedYou = true;
  }

  return map;
}
