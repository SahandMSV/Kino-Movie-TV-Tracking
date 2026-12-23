import "server-only";

import { cache } from "react";
import { Mute } from "@/lib/db/models/mute";
import {
  canView,
  canViewConnections,
  getRelationships,
  isBlockedBetween,
  privacyOf,
} from "./access";
import { findUserByUsername, getConnectionCounts, getMutualFriendCount } from "./queries";
import { getViewerId } from "./session";

export const getProfile = cache(async (username: string) => {
  const viewerId = await getViewerId();
  const user = await findUserByUsername(username);
  if (!user) return null;

  const id = String(user._id);
  if (viewerId && viewerId !== id && (await isBlockedBetween(viewerId, id))) return null;

  const muted = viewerId ? await Mute.exists({ muterId: viewerId, mutedId: id }) : null;
  const relationships = await getRelationships(viewerId, [id], new Set(muted ? [id] : []));
  const relationship = relationships.get(id)!;
  const privacy = privacyOf(user);
  const connectionsVisible = canViewConnections(relationship, privacy);

  const [counts, mutualCount] = await Promise.all([
    getConnectionCounts(id),
    viewerId && !relationship.isSelf && connectionsVisible
      ? getMutualFriendCount(viewerId, id)
      : Promise.resolve(0),
  ]);

  return {
    id,
    username: user.username,
    name: user.name || user.username,
    image: user.image ?? null,
    bio: canView(relationship, privacy, "profileInfo") ? (user.bio ?? null) : null,
    isPrivate: privacy.isPrivate,
    indexable:
      privacy.searchEngineIndexing && !privacy.isPrivate && privacy.discoverability === "public",
    relationship,
    connectionsVisible,
    signedIn: !!viewerId,
    counts,
    mutualCount,
  };
});

export type Profile = NonNullable<Awaited<ReturnType<typeof getProfile>>>;
