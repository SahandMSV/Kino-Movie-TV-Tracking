"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { User } from "@/lib/db/models/user";
import {
  MAX_FAVORITES,
  STAT_KEYS,
  VISIBILITIES,
  WATCHING_NOW_HOURS,
  type TitleRef,
} from "@/lib/social/constants";
import { getViewerId } from "@/lib/social/session";
import { titleSchema } from "@/lib/social/schemas";

export type ProfileActionResult = { error?: boolean };

async function updateViewer(
  operation: (viewerId: string) => Promise<ProfileActionResult | void>,
): Promise<ProfileActionResult> {
  try {
    const viewerId = await getViewerId();
    if (!viewerId) return { error: true };
    const result = await operation(viewerId);
    revalidatePath("/", "layout");
    return result ?? {};
  } catch (err) {
    console.error("Profile action error:", err);
    return { error: true };
  }
}

export async function setFavorites(input: TitleRef[]): Promise<ProfileActionResult> {
  return updateViewer(async viewerId => {
    const parsed = z
      .array(titleSchema)
      .max(MAX_FAVORITES * 2)
      .safeParse(input);
    if (!parsed.success) return { error: true };

    const unique = [...new Map(parsed.data.map(t => [`${t.mediaType}:${t.tmdbId}`, t])).values()];
    const withinLimit = (["movie", "tv"] as const).every(
      type => unique.filter(t => t.mediaType === type).length <= MAX_FAVORITES,
    );
    if (!withinLimit) return { error: true };

    await User.updateOne({ _id: viewerId }, { $set: { favorites: unique } });
  });
}

const watchingSchema = titleSchema.extend({
  visibility: z.enum(VISIBILITIES).nullable(),
});

export async function startWatchingNow(
  input: z.input<typeof watchingSchema>,
): Promise<ProfileActionResult> {
  return updateViewer(async viewerId => {
    const parsed = watchingSchema.safeParse(input);
    if (!parsed.success) return { error: true };

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + WATCHING_NOW_HOURS * 60 * 60 * 1000);
    await User.updateOne(
      { _id: viewerId },
      { $set: { watchingNow: { ...parsed.data, startedAt, expiresAt } } },
    );
  });
}

export async function setWatchingNowVisibility(
  visibility: (typeof VISIBILITIES)[number] | null,
): Promise<ProfileActionResult> {
  return updateViewer(async viewerId => {
    const parsed = z.enum(VISIBILITIES).nullable().safeParse(visibility);
    if (!parsed.success) return { error: true };
    await User.updateOne(
      { _id: viewerId, watchingNow: { $ne: null } },
      { $set: { "watchingNow.visibility": parsed.data } },
    );
  });
}

export async function endWatchingNow(): Promise<ProfileActionResult> {
  return updateViewer(async viewerId => {
    await User.updateOne({ _id: viewerId }, { $set: { watchingNow: null } });
  });
}

const statSchema = z.object({
  key: z.enum(STAT_KEYS),
  visibility: z.enum(VISIBILITIES).nullable(),
});

export async function setStatVisibility(
  input: z.input<typeof statSchema>,
): Promise<ProfileActionResult> {
  return updateViewer(async viewerId => {
    const parsed = statSchema.safeParse(input);
    if (!parsed.success) return { error: true };
    await User.updateOne(
      { _id: viewerId },
      { $set: { [`statVisibility.${parsed.data.key}`]: parsed.data.visibility } },
    );
  });
}
