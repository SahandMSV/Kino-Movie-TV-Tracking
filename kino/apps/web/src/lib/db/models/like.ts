import { Schema, model, models, Types, type Model } from "mongoose";

export type LikeTargetType = "review" | "list";

export type LikeDocument = {
  userId: Types.ObjectId;
  targetType: LikeTargetType;
  targetId: Types.ObjectId;
  createdAt: Date;
};

const LikeSchema = new Schema<LikeDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: ["review", "list"], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

LikeSchema.index({ userId: 1, targetType: 1, targetId: 1 }, { unique: true });
LikeSchema.index({ targetType: 1, targetId: 1 });

export const Like =
  (models.Like as Model<LikeDocument>) ?? model<LikeDocument>("Like", LikeSchema);
