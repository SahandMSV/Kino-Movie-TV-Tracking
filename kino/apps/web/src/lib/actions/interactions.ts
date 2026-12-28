"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";
import { Comment } from "@/lib/db/models/comment";
import { Like } from "@/lib/db/models/like";
import { List } from "@/lib/db/models/list";
import { Notification } from "@/lib/db/models/notification";
import { Review } from "@/lib/db/models/review";
import { User } from "@/lib/db/models/user";
import { getViewerId } from "@/lib/social/session";
import { isBlockedBetween } from "@/lib/social/access";

const targetSchema = z.object({
  targetType: z.enum(["review", "list"]),
  targetId: z.string().refine(id => Types.ObjectId.isValid(id)),
});

async function getTargetOwner(targetType: "review" | "list", targetId: string) {
  if (targetType === "review") {
    const review = await Review.findById(targetId).select("userId").lean();
    return review ? String(review.userId) : null;
  }
  const list = await List.findById(targetId).select("userId").lean();
  return list ? String(list.userId) : null;
}

async function notify(
  recipientId: string,
  actorId: string,
  type: "like_review" | "like_list" | "comment_review" | "comment_list" | "reply",
  targetType: "review" | "list" | "user" | null,
  targetId: string | null,
  commentId: string | null = null,
) {
  if (recipientId === actorId) return;

  const user = await User.findById(recipientId)
    .select("notificationPreferences")
    .lean<{ notificationPreferences?: Record<string, boolean> }>();
  const prefs = user?.notificationPreferences;

  const category = type === "reply" ? "replies" : "interactions";
  if (prefs && prefs[category] === false) return;

  await Notification.updateOne(
    {
      recipientId: new Types.ObjectId(recipientId),
      actorId: new Types.ObjectId(actorId),
      type,
      targetId: targetId ? new Types.ObjectId(targetId) : null,
    },
    {
      $setOnInsert: {
        recipientId: new Types.ObjectId(recipientId),
        actorId: new Types.ObjectId(actorId),
        type,
        targetType,
        targetId: targetId ? new Types.ObjectId(targetId) : null,
        commentId: commentId ? new Types.ObjectId(commentId) : null,
        read: false,
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
}

export async function toggleLike(input: z.input<typeof targetSchema>) {
  try {
    const viewerId = await getViewerId();
    const parsed = targetSchema.safeParse(input);
    if (!viewerId || !parsed.success) return { error: true };

    const { targetType, targetId } = parsed.data;
    const ownerId = await getTargetOwner(targetType, targetId);
    if (!ownerId) return { error: true };
    if (await isBlockedBetween(viewerId, ownerId)) return { error: true };

    const existing = await Like.findOne({
      userId: viewerId,
      targetType,
      targetId,
    });

    if (existing) {
      await Like.deleteOne({ _id: existing._id });
      await Notification.deleteOne({
        recipientId: ownerId,
        actorId: viewerId,
        type: targetType === "review" ? "like_review" : "like_list",
        targetId,
      });
      revalidatePath("/", "layout");
      return { liked: false };
    }

    await Like.create({ userId: viewerId, targetType, targetId });
    await notify(
      ownerId,
      viewerId,
      targetType === "review" ? "like_review" : "like_list",
      targetType,
      targetId,
    );
    revalidatePath("/", "layout");
    return { liked: true };
  } catch (err) {
    console.error("toggleLike error:", err);
    return { error: true };
  }
}

const commentSchema = targetSchema.extend({
  body: z.string().trim().min(1).max(2000),
  parentId: z.string().refine(id => Types.ObjectId.isValid(id)).nullable().optional(),
  spoiler: z.boolean().default(false),
});

export async function createComment(input: z.input<typeof commentSchema>) {
  try {
    const viewerId = await getViewerId();
    const parsed = commentSchema.safeParse(input);
    if (!viewerId || !parsed.success) return { error: true };

    const { targetType, targetId, body, parentId, spoiler } = parsed.data;
    const ownerId = await getTargetOwner(targetType, targetId);
    if (!ownerId) return { error: true };
    if (await isBlockedBetween(viewerId, ownerId)) return { error: true };

    if (parentId) {
      const parent = await Comment.findById(parentId).lean();
      if (!parent || String(parent.targetId) !== targetId) return { error: true };
    }

    const comment = await Comment.create({
      userId: viewerId,
      targetType,
      targetId,
      parentId: parentId ?? null,
      body,
      spoiler,
    });

    if (parentId) {
      const parent = await Comment.findById(parentId).select("userId").lean();
      if (parent) {
        await notify(String(parent.userId), viewerId, "reply", targetType, targetId, String(comment._id));
      }
    } else {
      await notify(
        ownerId,
        viewerId,
        targetType === "review" ? "comment_review" : "comment_list",
        targetType,
        targetId,
        String(comment._id),
      );
    }

    revalidatePath("/", "layout");
    return { id: String(comment._id) };
  } catch (err) {
    console.error("createComment error:", err);
    return { error: true };
  }
}

export async function deleteComment(commentId: string) {
  try {
    const viewerId = await getViewerId();
    if (!viewerId || !Types.ObjectId.isValid(commentId)) return { error: true };

    const comment = await Comment.findById(commentId);
    if (!comment || String(comment.userId) !== viewerId) return { error: true };

    await Comment.deleteMany({
      $or: [{ _id: commentId }, { parentId: commentId }],
    });
    await Notification.deleteMany({ commentId });
    revalidatePath("/", "layout");
    return {};
  } catch (err) {
    console.error("deleteComment error:", err);
    return { error: true };
  }
}
