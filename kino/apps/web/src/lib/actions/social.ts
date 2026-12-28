"use server";

import { revalidatePath } from "next/cache";
import { isValidObjectId, Types } from "mongoose";
import { z } from "zod";
import { Block } from "@/lib/db/models/block";
import { Follow } from "@/lib/db/models/follow";
import { Mute } from "@/lib/db/models/mute";
import { Notification } from "@/lib/db/models/notification";
import { User } from "@/lib/db/models/user";
import {
  canViewConnections,
  getRelationships,
  isBlockedBetween,
  privacyOf,
} from "@/lib/social/access";
import { CONNECTION_LISTS, PEOPLE_SORTS, type Person } from "@/lib/social/constants";
import {
  findUserByUsername,
  listConnectionPeople,
  PEOPLE_PAGE_SIZE,
  searchUsers,
} from "@/lib/social/queries";
import { getViewerId } from "@/lib/social/session";

export type SocialError = "unauthorized" | "not_found" | "failed";

async function createNotification(
  recipientId: string,
  actorId: string,
  type: "follow" | "follow_request" | "follow_accepted",
) {
  if (recipientId === actorId) return;
  const user = await User.findById(recipientId)
    .select("notificationPreferences")
    .lean<{ notificationPreferences?: { connections?: boolean } }>();
  if (user?.notificationPreferences?.connections === false) return;
  const rid = new Types.ObjectId(recipientId);
  const aid = new Types.ObjectId(actorId);
  await Notification.updateOne(
    { recipientId: rid, actorId: aid, type, targetId: null },
    {
      $setOnInsert: {
        recipientId: rid,
        actorId: aid,
        type,
        targetType: "user",
        targetId: null,
        commentId: null,
        read: false,
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
}

export type SocialActionResult = { error?: SocialError };

const idSchema = z.string().refine(value => isValidObjectId(value));

async function runOnTarget(
  targetId: string,
  operation: (viewerId: string, targetId: string) => Promise<SocialActionResult | void>,
): Promise<SocialActionResult> {
  try {
    const viewerId = await getViewerId();
    if (!viewerId) return { error: "unauthorized" };

    const parsed = idSchema.safeParse(targetId);
    if (!parsed.success || parsed.data === viewerId) return { error: "not_found" };

    const result = await operation(viewerId, parsed.data);
    revalidatePath("/", "layout");
    return result ?? {};
  } catch (err) {
    console.error("Social action error:", err);
    return { error: "failed" };
  }
}

function isDuplicateKey(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && err.code === 11000;
}

export async function followUser(targetId: string) {
  return runOnTarget(targetId, async (viewerId, id) => {
    const target = await User.findById(id).select("privacy").lean();
    if (!target || (await isBlockedBetween(viewerId, id))) return { error: "not_found" };

    const { isPrivate } = privacyOf(target);

    try {
      await Follow.updateOne(
        { followerId: viewerId, followingId: id },
        {
          $setOnInsert: {
            status: isPrivate ? "pending" : "active",
            acceptedAt: isPrivate ? null : new Date(),
          },
        },
        { upsert: true },
      );
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
    }

    if (await isBlockedBetween(viewerId, id)) {
      await Follow.deleteOne({ followerId: viewerId, followingId: id });
      return { error: "not_found" };
    }

    await createNotification(id, viewerId, isPrivate ? "follow_request" : "follow");
  });
}

export async function unfollowUser(targetId: string) {
  return runOnTarget(targetId, async (viewerId, id) => {
    await Follow.deleteOne({ followerId: viewerId, followingId: id });
  });
}

export async function acceptFollowRequest(targetId: string) {
  return runOnTarget(targetId, async (viewerId, id) => {
    if (await isBlockedBetween(viewerId, id)) return { error: "not_found" };
    const result = await Follow.updateOne(
      { followerId: id, followingId: viewerId, status: "pending" },
      { $set: { status: "active", acceptedAt: new Date() } },
    );
    if (result.modifiedCount > 0) {
      await createNotification(id, viewerId, "follow_accepted");
    }
  });
}

export async function declineFollowRequest(targetId: string) {
  return runOnTarget(targetId, async (viewerId, id) => {
    await Follow.deleteOne({ followerId: id, followingId: viewerId, status: "pending" });
  });
}

export async function removeFollower(targetId: string) {
  return runOnTarget(targetId, async (viewerId, id) => {
    await Follow.deleteOne({ followerId: id, followingId: viewerId });
  });
}

export async function blockUser(targetId: string) {
  return runOnTarget(targetId, async (viewerId, id) => {
    if (!(await User.exists({ _id: id }))) return { error: "not_found" };

    try {
      await Block.updateOne(
        { blockerId: viewerId, blockedId: id },
        { $setOnInsert: { blockerId: viewerId, blockedId: id } },
        { upsert: true },
      );
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
    }

    await Promise.all([
      Follow.deleteMany({
        $or: [
          { followerId: viewerId, followingId: id },
          { followerId: id, followingId: viewerId },
        ],
      }),
      Mute.deleteOne({ muterId: viewerId, mutedId: id }),
    ]);
  });
}

export async function unblockUser(targetId: string) {
  return runOnTarget(targetId, async (viewerId, id) => {
    await Block.deleteOne({ blockerId: viewerId, blockedId: id });
  });
}

export async function muteUser(targetId: string) {
  return runOnTarget(targetId, async (viewerId, id) => {
    if (!(await User.exists({ _id: id })) || (await isBlockedBetween(viewerId, id))) {
      return { error: "not_found" };
    }
    try {
      await Mute.updateOne(
        { muterId: viewerId, mutedId: id },
        { $setOnInsert: { muterId: viewerId, mutedId: id } },
        { upsert: true },
      );
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
    }
  });
}

export async function unmuteUser(targetId: string) {
  return runOnTarget(targetId, async (viewerId, id) => {
    await Mute.deleteOne({ muterId: viewerId, mutedId: id });
  });
}

const listSchema = z.object({
  list: z.enum(CONNECTION_LISTS),
  username: z.string().max(32).optional(),
  query: z.string().max(80).default(""),
  sort: z.enum(PEOPLE_SORTS).default("recent"),
  limit: z.number().int().min(1).max(500).default(PEOPLE_PAGE_SIZE),
});

export async function listPeople(
  input: z.input<typeof listSchema>,
): Promise<{ people: Person[]; hasMore: boolean; error?: SocialError }> {
  const empty = { people: [], hasMore: false };

  try {
    const viewerId = await getViewerId();
    if (!viewerId) return { ...empty, error: "unauthorized" };

    const parsed = listSchema.safeParse(input);
    if (!parsed.success) return { ...empty, error: "failed" };

    const { list, username, query, sort, limit } = parsed.data;

    if (list === "search") return await searchUsers(viewerId, query, limit);

    let ownerId = viewerId;

    if (username) {
      const owner = await findUserByUsername(username);
      if (!owner) return { ...empty, error: "not_found" };
      ownerId = String(owner._id);

      if (ownerId !== viewerId) {
        if (list === "incoming" || list === "outgoing") return { ...empty, error: "not_found" };
        if (await isBlockedBetween(viewerId, ownerId)) return { ...empty, error: "not_found" };

        const relationship = (await getRelationships(viewerId, [ownerId])).get(ownerId)!;
        if (!canViewConnections(relationship, privacyOf(owner))) {
          return { ...empty, error: "not_found" };
        }
      }
    }

    return await listConnectionPeople({ viewerId, ownerId, list, query, sort, limit });
  } catch (err) {
    console.error("listPeople error:", err);
    return { ...empty, error: "failed" };
  }
}

export async function getPendingRequestCount(): Promise<number> {
  const viewerId = await getViewerId();
  if (!viewerId) return 0;
  return Follow.countDocuments({ followingId: viewerId, status: "pending" });
}
