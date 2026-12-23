import { Schema, model, models, Types, type Model } from "mongoose";

export type BlockDocument = {
  blockerId: Types.ObjectId;
  blockedId: Types.ObjectId;
  createdAt: Date;
};

const BlockSchema = new Schema<BlockDocument>(
  {
    blockerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    blockedId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

BlockSchema.index({ blockerId: 1, blockedId: 1 }, { unique: true });
BlockSchema.index({ blockedId: 1 });

export const Block =
  (models.Block as Model<BlockDocument>) ?? model<BlockDocument>("Block", BlockSchema);
