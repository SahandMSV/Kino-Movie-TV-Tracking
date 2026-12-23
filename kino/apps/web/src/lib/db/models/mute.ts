import { Schema, model, models, Types, type Model } from "mongoose";

export type MuteDocument = {
  muterId: Types.ObjectId;
  mutedId: Types.ObjectId;
  createdAt: Date;
};

const MuteSchema = new Schema<MuteDocument>(
  {
    muterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    mutedId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

MuteSchema.index({ muterId: 1, mutedId: 1 }, { unique: true });
MuteSchema.index({ mutedId: 1 });

export const Mute = (models.Mute as Model<MuteDocument>) ?? model<MuteDocument>("Mute", MuteSchema);
