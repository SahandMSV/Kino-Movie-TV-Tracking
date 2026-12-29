import "server-only";

import { Types } from "mongoose";
import { Follow } from "@/lib/db/models/follow";
import { Mute } from "@/lib/db/models/mute";
import { User } from "@/lib/db/models/user";
import { WatchEntry } from "@/lib/db/models/watch-entry";
import { canView, emptyRelationship, getBlockedIds, privacyOf } from "./access";
import type { PrivacySettings, Relationship } from "./constants";

export type ShowWatcher = {
  id: string;
  username: string;
  name: string;
  image: string | null;
};

function hasRegularEpisode(entry: {
  status?: string;
  watchedEpisodes?: { season: number; episode: number }[] | null;
}): boolean {
  if (entry.status === "dropped") return false;
  const eps = entry.watchedEpisodes ?? [];
  return eps.some(e => e.season > 0);
}

export async function getShowFollowersWatched(
  viewerId: string | null,
  tmdbId: number,
): Promise<ShowWatcher[]> {
  if (!viewerId) return [];

  const [follows, mutes, blocked] = await Promise.all([
    Follow.find({ followerId: viewerId, status: "active" }).lean(),
    Mute.find({ muterId: viewerId }).lean(),
    getBlockedIds(viewerId),
  ]);

  const muted = new Set(mutes.map(m => String(m.mutedId)));
  const followingIds = follows
    .map(f => String(f.followingId))
    .filter(id => !muted.has(id) && !blocked.has(id));

  if (!followingIds.length) return [];

  const objectIds = followingIds.map(id => new Types.ObjectId(id));

  const [entries, users] = await Promise.all([
    WatchEntry.find({
      userId: { $in: objectIds },
      tmdbId,
      mediaType: "tv",
      status: { $ne: "dropped" },
    })
      .select("userId status visibility watchedEpisodes")
      .lean(),
    User.find({ _id: { $in: objectIds } })
      .select("username name image privacy")
      .lean(),
  ]);

  const userMap = new Map(
    users.map(u => [
      String(u._id),
      {
        username: u.username,
        name: u.name || u.username,
        image: (u.image as string | null | undefined) ?? null,
        privacy: privacyOf(u),
      },
    ]),
  );

  const followerView: Relationship = { ...emptyRelationship(), following: "active" };
  const result: ShowWatcher[] = [];
  const seen = new Set<string>();

  for (const entry of entries) {
    const id = String(entry.userId);
    if (seen.has(id)) continue;
    if (!hasRegularEpisode(entry)) continue;

    const user = userMap.get(id);
    if (!user) continue;

    const resource =
      entry.status === "watched"
        ? "history"
        : "progress";
    if (!canView(followerView, user.privacy as PrivacySettings, resource, entry.visibility as never)) {
      continue;
    }

    seen.add(id);
    result.push({
      id,
      username: user.username,
      name: user.name,
      image: user.image,
    });
  }

  result.sort((a, b) => a.name.localeCompare(b.name));
  return result;
}
