import { Schema, model, models, type InferSchemaType, Types } from "mongoose";
import { VISIBILITIES } from "@/lib/social/constants";

export const WATCH_STATUSES = ["plan_to_watch", "watched", "dropped"] as const;

export type WatchStatus = (typeof WATCH_STATUSES)[number];

const WatchedEpisodeSchema = new Schema(
  {
    season: { type: Number, required: true, min: 0 },
    episode: { type: Number, required: true, min: 1 },
    watchedAt: { type: Date, default: null },
  },
  { _id: false },
);

const WatchEntrySchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tmdbId: {
      type: Number,
      required: true,
    },
    mediaType: {
      type: String,
      enum: ["movie", "tv"],
      required: true,
    },
    status: {
      type: String,
      enum: WATCH_STATUSES,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    posterPath: {
      type: String,
      default: null,
    },
    watchedAt: {
      type: Date,
      default: null,
    },
    rating: {
      type: Number,
      min: 0.5,
      max: 10,
      default: null,
    },
    ratedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      maxlength: 4000,
      default: null,
      trim: true,
    },
    visibility: {
      type: String,
      enum: [...VISIBILITIES, null],
      default: null,
    },
    watchedEpisodes: {
      type: [WatchedEpisodeSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

WatchEntrySchema.index({ userId: 1, tmdbId: 1, mediaType: 1 }, { unique: true });
WatchEntrySchema.index({ userId: 1, status: 1, updatedAt: -1 });
WatchEntrySchema.index({ tmdbId: 1, mediaType: 1, updatedAt: -1 });

export type WatchEntryDocument = InferSchemaType<typeof WatchEntrySchema> & {
  _id: Types.ObjectId;
};

export type WatchedEpisode = {
  season: number;
  episode: number;
};

export const WatchEntry = models.WatchEntry ?? model("WatchEntry", WatchEntrySchema);
