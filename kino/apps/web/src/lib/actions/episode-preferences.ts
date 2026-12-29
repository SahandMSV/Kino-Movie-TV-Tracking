"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { ShowPreference } from "@/lib/db/models/show-preference";
import { User } from "@/lib/db/models/user";
import {
  GAP_MODES,
  toEpisodePreferences,
  toShowPreferences,
  type EpisodePreferences,
  type ShowPreferences,
} from "@/lib/episodes/preferences";

const accountSchema = z.object({
  latestFirst: z.boolean().optional(),
  gapMode: z.enum(GAP_MODES).optional(),
});

const showSchema = z.object({
  tmdbId: z.number().int().positive(),
  absoluteNumbering: z.boolean().optional(),
  includeSpecials: z.boolean().optional(),
});

async function requireUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function getEpisodePreferences(
  tmdbId: number,
): Promise<{ account: EpisodePreferences; show: ShowPreferences }> {
  const userId = await requireUserId();
  if (!userId) return { account: toEpisodePreferences(null), show: toShowPreferences(null) };

  await connectMongoose();
  const [user, show] = await Promise.all([
    User.findById(userId).select("preferences").lean<{ preferences?: { episodes?: unknown } }>(),
    ShowPreference.findOne({ userId, tmdbId }).lean(),
  ]);

  return {
    account: toEpisodePreferences(user?.preferences?.episodes),
    show: toShowPreferences(show),
  };
}

export async function updateEpisodePreferences(
  input: z.infer<typeof accountSchema>,
): Promise<{ success: boolean }> {
  const userId = await requireUserId();
  const parsed = accountSchema.safeParse(input);
  if (!userId || !parsed.success) return { success: false };

  try {
    await connectMongoose();
    const update = Object.fromEntries(
      Object.entries(parsed.data).map(([key, value]) => [`preferences.episodes.${key}`, value]),
    );
    await User.findByIdAndUpdate(userId, { $set: update });
    revalidatePath("/settings");
    return { success: true };
  } catch (err) {
    console.error("updateEpisodePreferences error:", err);
    return { success: false };
  }
}

export async function updateShowPreferences(
  input: z.infer<typeof showSchema>,
): Promise<{ success: boolean }> {
  const userId = await requireUserId();
  const parsed = showSchema.safeParse(input);
  if (!userId || !parsed.success) return { success: false };

  const { tmdbId, ...values } = parsed.data;

  try {
    await connectMongoose();
    await ShowPreference.updateOne({ userId, tmdbId }, { $set: values }, { upsert: true });
    revalidatePath(`/tv/${tmdbId}`);
    return { success: true };
  } catch (err) {
    console.error("updateShowPreferences error:", err);
    return { success: false };
  }
}
