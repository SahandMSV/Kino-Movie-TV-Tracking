"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";
import { Notification } from "@/lib/db/models/notification";
import { User } from "@/lib/db/models/user";
import { getViewerId } from "@/lib/social/session";

type ActorLean = {
  _id: Types.ObjectId;
  username: string;
  name?: string | null;
  image?: string | null;
};

export async function getNotifications(limit = 40) {
  const viewerId = await getViewerId();
  if (!viewerId) return { items: [], unread: 0 };

  const [items, unread] = await Promise.all([
    Notification.find({ recipientId: viewerId }).sort({ createdAt: -1 }).limit(limit).lean(),
    Notification.countDocuments({ recipientId: viewerId, read: false }),
  ]);

  const actorIds = [...new Set(items.map(n => String(n.actorId)))];
  const users = await User.find({ _id: { $in: actorIds } })
    .select("username name image")
    .lean<ActorLean[]>();
  const byId = new Map(users.map(u => [String(u._id), u]));

  return {
    items: items.map(n => {
      const actor = byId.get(String(n.actorId));
      return {
        id: String(n._id),
        type: n.type,
        targetType: n.targetType,
        targetId: n.targetId ? String(n.targetId) : null,
        commentId: n.commentId ? String(n.commentId) : null,
        read: n.read,
        at: new Date(n.createdAt).toISOString(),
        actor: actor
          ? {
              id: String(actor._id),
              username: actor.username,
              name: actor.name || actor.username,
              image: actor.image ?? null,
            }
          : null,
      };
    }),
    unread,
  };
}

export async function getUnreadNotificationCount() {
  const viewerId = await getViewerId();
  if (!viewerId) return 0;
  return Notification.countDocuments({ recipientId: viewerId, read: false });
}

export async function markNotificationsRead(ids?: string[]) {
  try {
    const viewerId = await getViewerId();
    if (!viewerId) return { error: true };

    if (ids?.length) {
      await Notification.updateMany(
        {
          recipientId: viewerId,
          _id: { $in: ids.filter(id => Types.ObjectId.isValid(id)) },
        },
        { $set: { read: true } },
      );
    } else {
      await Notification.updateMany(
        { recipientId: viewerId, read: false },
        { $set: { read: true } },
      );
    }
    revalidatePath("/notifications");
    return {};
  } catch (err) {
    console.error("markNotificationsRead error:", err);
    return { error: true };
  }
}

const prefsSchema = z.object({
  connections: z.boolean(),
  interactions: z.boolean(),
  replies: z.boolean(),
  activity: z.boolean(),
});

export async function updateNotificationPreferences(input: z.input<typeof prefsSchema>) {
  try {
    const viewerId = await getViewerId();
    const parsed = prefsSchema.safeParse(input);
    if (!viewerId || !parsed.success) return { error: true };

    await User.updateOne(
      { _id: viewerId },
      { $set: { notificationPreferences: parsed.data } },
    );
    revalidatePath("/settings");
    return {};
  } catch (err) {
    console.error("updateNotificationPreferences error:", err);
    return { error: true };
  }
}

export async function getNotificationPreferences() {
  const viewerId = await getViewerId();
  if (!viewerId) return null;
  const user = await User.findById(viewerId)
    .select("notificationPreferences")
    .lean<{ notificationPreferences?: z.infer<typeof prefsSchema> }>();
  const prefs = user?.notificationPreferences;
  return (
    prefs ?? {
      connections: true,
      interactions: true,
      replies: true,
      activity: false,
    }
  );
}
