import { Schema, model, models, type InferSchemaType } from "mongoose";
import { GAP_MODES } from "@/lib/episodes/preferences";
import {
  ACTIVITY_TYPES,
  DEFAULT_PRIVACY,
  PRIVACY_RESOURCES,
  STAT_KEYS,
  VISIBILITIES,
} from "@/lib/social/constants";

const privacyFields = Object.fromEntries(
  PRIVACY_RESOURCES.map(resource => [
    resource,
    { type: String, enum: VISIBILITIES, default: DEFAULT_PRIVACY[resource] },
  ]),
);

const statFields = Object.fromEntries(
  STAT_KEYS.map(key => [key, { type: String, enum: [...VISIBILITIES, null], default: null }]),
);

const titleFields = {
  tmdbId: { type: Number, required: true },
  mediaType: { type: String, enum: ["movie", "tv"], required: true },
  title: { type: String, required: true, trim: true, maxlength: 500 },
  posterPath: { type: String, default: null },
};

const FavoriteSchema = new Schema(titleFields, { _id: false });

const WatchingNowSchema = new Schema(
  {
    ...titleFields,
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    visibility: { type: String, enum: [...VISIBILITIES, null], default: null },
  },
  { _id: false },
);

const UserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 32,
      match: [/^[a-z0-9_]+$/, "Username can only contain letters, numbers and underscores"],
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    name: {
      type: String,
      trim: true,
    },
    image: {
      type: String,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 280,
      default: null,
    },
    emailVerified: {
      type: Date,
    },
    preferences: {
      language: { type: String, default: "en" },
      theme: { type: String, default: "system" },
      lockEnglishPosters: { type: Boolean, default: true },
      episodes: {
        latestFirst: { type: Boolean, default: false },
        hideSpoilers: { type: Boolean, default: true },
        showRatings: { type: Boolean, default: true },
        gapMode: { type: String, enum: GAP_MODES, default: "ask" },
      },
    },
    privacy: {
      isPrivate: { type: Boolean, default: DEFAULT_PRIVACY.isPrivate },
      searchEngineIndexing: { type: Boolean, default: DEFAULT_PRIVACY.searchEngineIndexing },
      ...privacyFields,
    },
    favorites: { type: [FavoriteSchema], default: [] },
    watchingNow: { type: WatchingNowSchema, default: null },
    statVisibility: statFields,
    feedHiddenTypes: { type: [{ type: String, enum: ACTIVITY_TYPES }], default: [] },
    notificationPreferences: {
      connections: { type: Boolean, default: true },
      interactions: { type: Boolean, default: true },
      replies: { type: Boolean, default: true },
      activity: { type: Boolean, default: false },
    },
    trakt: {
      connected: { type: Boolean, default: false },
      username: { type: String, default: null },
      accessToken: {
        type: String,
        default: null,
        select: false,
      },
      refreshToken: {
        type: String,
        default: null,
        select: false,
      },
      expiresAt: {
        type: Date,
        default: null,
      },
      connectedAt: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  },
);

export type UserDocument = InferSchemaType<typeof UserSchema> & {
  _id: Schema.Types.ObjectId;
};

export const User = models.User || model("User", UserSchema);
