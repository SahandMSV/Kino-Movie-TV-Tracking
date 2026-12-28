"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Review } from "@/lib/db/models/review";
import { recordReviewActivity, removeReviewActivity } from "@/lib/social/activity";
import { VISIBILITIES } from "@/lib/social/constants";
import { titleSchema } from "@/lib/social/schemas";
import { getViewerId } from "@/lib/social/session";

const reviewSchema = titleSchema.extend({
  body: z.string().trim().min(1).max(5000),
  visibility: z.enum(VISIBILITIES).nullable(),
  spoiler: z.boolean().default(false),
});

export async function saveReview(
  input: z.input<typeof reviewSchema>,
): Promise<{ error?: boolean }> {
  try {
    const viewerId = await getViewerId();
    const parsed = reviewSchema.safeParse(input);
    if (!viewerId || !parsed.success) return { error: true };

    const { tmdbId, mediaType, ...data } = parsed.data;
    await Review.updateOne(
      { userId: viewerId, tmdbId, mediaType },
      { $set: data },
      { upsert: true },
    );
    await recordReviewActivity(viewerId, { tmdbId, mediaType });
    revalidatePath("/", "layout");
    return {};
  } catch (err) {
    console.error("saveReview error:", err);
    return { error: true };
  }
}

export async function deleteReview(input: {
  tmdbId: number;
  mediaType: "movie" | "tv";
}): Promise<{ error?: boolean }> {
  try {
    const viewerId = await getViewerId();
    const parsed = titleSchema.pick({ tmdbId: true, mediaType: true }).safeParse(input);
    if (!viewerId || !parsed.success) return { error: true };

    await Review.deleteOne({ userId: viewerId, ...parsed.data });
    await removeReviewActivity(viewerId, parsed.data);
    revalidatePath("/", "layout");
    return {};
  } catch (err) {
    console.error("deleteReview error:", err);
    return { error: true };
  }
}
