import { Schema, model, models, Types, type Model } from "mongoose";
import { VISIBILITIES, type TitleRef, type Visibility } from "@/lib/social/constants";

export type ListDocument = {
  userId: Types.ObjectId;
  name: string;
  description: string | null;
  visibility: Visibility | null;
  featured: boolean;
  items: TitleRef[];
  createdAt: Date;
  updatedAt: Date;
};

const ItemSchema = new Schema(
  {
    tmdbId: { type: Number, required: true },
    mediaType: { type: String, enum: ["movie", "tv"], required: true },
    title: { type: String, required: true, trim: true, maxlength: 500 },
    posterPath: { type: String, default: null },
  },
  { _id: false },
);

const ListSchema = new Schema<ListDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: null },
    visibility: { type: String, enum: [...VISIBILITIES, null], default: null },
    featured: { type: Boolean, default: false },
    items: { type: [ItemSchema], default: [] },
  },
  { timestamps: true },
);

ListSchema.index({ userId: 1, updatedAt: -1 });
ListSchema.index({ "items.tmdbId": 1, "items.mediaType": 1 });

export const List = (models.List as Model<ListDocument>) ?? model<ListDocument>("List", ListSchema);
