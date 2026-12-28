import { Schema, model, models, Types, type Model } from "mongoose";
import { VISIBILITIES, type MediaType, type Visibility } from "@/lib/social/constants";

export type ReviewDocument = {
  userId: Types.ObjectId;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  body: string;
  visibility: Visibility | null;
  spoiler: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const ReviewSchema = new Schema<ReviewDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tmdbId: { type: Number, required: true },
    mediaType: { type: String, enum: ["movie", "tv"], required: true },
    title: { type: String, required: true, trim: true, maxlength: 500 },
    posterPath: { type: String, default: null },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    visibility: { type: String, enum: [...VISIBILITIES, null], default: null },
    spoiler: { type: Boolean, default: false },
  },
  { timestamps: true },
);

ReviewSchema.index({ userId: 1, tmdbId: 1, mediaType: 1 }, { unique: true });
ReviewSchema.index({ tmdbId: 1, mediaType: 1, createdAt: -1 });

export const Review =
  (models.Review as Model<ReviewDocument>) ?? model<ReviewDocument>("Review", ReviewSchema);
