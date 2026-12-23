import { Schema, model, models, Types, type Model } from "mongoose";

export type FollowStatus = "pending" | "active";

export type FollowDocument = {
  followerId: Types.ObjectId;
  followingId: Types.ObjectId;
  status: FollowStatus;
  acceptedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const FollowSchema = new Schema<FollowDocument>(
  {
    followerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    followingId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["pending", "active"], required: true },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

FollowSchema.index({ followerId: 1, followingId: 1 }, { unique: true });
FollowSchema.index({ followerId: 1, status: 1 });
FollowSchema.index({ followingId: 1, status: 1 });

export const Follow =
  (models.Follow as Model<FollowDocument>) ?? model<FollowDocument>("Follow", FollowSchema);
