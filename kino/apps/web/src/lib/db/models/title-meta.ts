import { Schema, model, models, type Model } from "mongoose";
import type { MediaType } from "@/lib/social/constants";

export type MetaPerson = { id: number; name: string };

export type TitleMetaDocument = {
  tmdbId: number;
  mediaType: MediaType;
  runtime: number;
  episodeCount: number;
  genreIds: number[];
  year: number | null;
  language: string | null;
  countries: string[];
  actors: MetaPerson[];
  directors: MetaPerson[];
  fetchedAt: Date;
};

const PersonSchema = new Schema(
  { id: { type: Number, required: true }, name: { type: String, required: true } },
  { _id: false },
);

const TitleMetaSchema = new Schema<TitleMetaDocument>({
  tmdbId: { type: Number, required: true },
  mediaType: { type: String, enum: ["movie", "tv"], required: true },
  runtime: { type: Number, default: 0 },
  episodeCount: { type: Number, default: 0 },
  genreIds: { type: [Number], default: [] },
  year: { type: Number, default: null },
  language: { type: String, default: null },
  countries: { type: [String], default: [] },
  actors: { type: [PersonSchema], default: [] },
  directors: { type: [PersonSchema], default: [] },
  fetchedAt: { type: Date, required: true },
});

TitleMetaSchema.index({ tmdbId: 1, mediaType: 1 }, { unique: true });

export const TitleMeta =
  (models.TitleMeta as Model<TitleMetaDocument>) ??
  model<TitleMetaDocument>("TitleMeta", TitleMetaSchema);
