import { Schema, model, models, Types, type Model } from "mongoose";
import { ACTIVITY_TYPES, type ActivityType, type MediaType } from "@/lib/social/constants";

export type ActivityDocument = {
  actorId: Types.ObjectId;
  key: string;
  type: ActivityType;
  tmdbId: number | null;
  mediaType: MediaType | null;
  listId: Types.ObjectId | null;
  episodes: { season: number; episode: number }[];
  at: Date;
};

const EpisodeSchema = new Schema(
  {
    season: { type: Number, required: true },
    episode: { type: Number, required: true },
  },
  { _id: false },
);

const ActivitySchema = new Schema<ActivityDocument>({
  actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  key: { type: String, required: true },
  type: { type: String, enum: ACTIVITY_TYPES, required: true },
  tmdbId: { type: Number, default: null },
  mediaType: { type: String, enum: ["movie", "tv", null], default: null },
  listId: { type: Schema.Types.ObjectId, ref: "List", default: null },
  episodes: { type: [EpisodeSchema], default: [] },
  at: { type: Date, required: true },
});

ActivitySchema.index({ actorId: 1, key: 1 }, { unique: true });
ActivitySchema.index({ actorId: 1, at: -1, _id: -1 });

export const Activity =
  (models.Activity as Model<ActivityDocument>) ??
  model<ActivityDocument>("Activity", ActivitySchema);
