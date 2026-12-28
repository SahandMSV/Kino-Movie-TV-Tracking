import { Schema, model, models, Types, type Model } from "mongoose";

export const NOTIFICATION_TYPES = [
  "follow",
  "follow_request",
  "follow_accepted",
  "like_review",
  "like_list",
  "comment_review",
  "comment_list",
  "reply",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type NotificationDocument = {
  recipientId: Types.ObjectId;
  actorId: Types.ObjectId;
  type: NotificationType;
  targetType: "review" | "list" | "user" | null;
  targetId: Types.ObjectId | null;
  commentId: Types.ObjectId | null;
  read: boolean;
  createdAt: Date;
};

const NotificationSchema = new Schema<NotificationDocument>(
  {
    recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    targetType: { type: String, enum: ["review", "list", "user", null], default: null },
    targetId: { type: Schema.Types.ObjectId, default: null },
    commentId: { type: Schema.Types.ObjectId, ref: "Comment", default: null },
    read: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

NotificationSchema.index({ recipientId: 1, createdAt: -1 });
NotificationSchema.index({ recipientId: 1, read: 1 });
NotificationSchema.index(
  { recipientId: 1, actorId: 1, type: 1, targetId: 1 },
  { unique: true, partialFilterExpression: { type: { $in: ["like_review", "like_list"] } } },
);

export const Notification =
  (models.Notification as Model<NotificationDocument>) ??
  model<NotificationDocument>("Notification", NotificationSchema);
