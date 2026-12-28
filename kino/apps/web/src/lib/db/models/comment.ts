import { Schema, model, models, Types, type Model } from "mongoose";

export type CommentTargetType = "review" | "list";

export type CommentDocument = {
  userId: Types.ObjectId;
  targetType: CommentTargetType;
  targetId: Types.ObjectId;
  parentId: Types.ObjectId | null;
  body: string;
  spoiler: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const CommentSchema = new Schema<CommentDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: ["review", "list"], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    parentId: { type: Schema.Types.ObjectId, ref: "Comment", default: null },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    spoiler: { type: Boolean, default: false },
  },
  { timestamps: true },
);

CommentSchema.index({ targetType: 1, targetId: 1, createdAt: 1 });
CommentSchema.index({ parentId: 1 });
CommentSchema.index({ userId: 1 });

export const Comment =
  (models.Comment as Model<CommentDocument>) ?? model<CommentDocument>("Comment", CommentSchema);
