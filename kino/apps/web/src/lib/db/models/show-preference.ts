import { Schema, model, models } from "mongoose";

const ShowPreferenceSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tmdbId: { type: Number, required: true },
    absoluteNumbering: { type: Boolean, default: false },
    includeSpecials: { type: Boolean, default: false },
  },
  { timestamps: true },
);

ShowPreferenceSchema.index({ userId: 1, tmdbId: 1 }, { unique: true });

export const ShowPreference =
  models.ShowPreference ?? model("ShowPreference", ShowPreferenceSchema);
