"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { User } from "@/lib/db/models/user";
import { GAP_MODES, toEpisodePreferences } from "@/lib/episodes/preferences";
import { ALL_LANGUAGES } from "@/tolgee/shared";

const preferencesSchema = z.object({
  language: z.enum(ALL_LANGUAGES).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  lockEnglishPosters: z.boolean().optional(),
  name: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(280).optional(),
  episodes: z
    .object({
      latestFirst: z.boolean(),
      hideSpoilers: z.boolean(),
      showRatings: z.boolean(),
      gapMode: z.enum(GAP_MODES),
    })
    .optional(),
});

export type SettingsActionResult = {
  success?: boolean;
  error?: string;
};

async function requireUserId() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return session.user.id;
}

export async function updatePreferences(
  input: z.infer<typeof preferencesSchema>,
): Promise<SettingsActionResult> {
  const userId = await requireUserId();
  if (!userId) return { error: "You must be signed in" };

  const parsed = preferencesSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid settings" };

  try {
    await connectMongoose();

    const update: Record<string, unknown> = {};
    if (parsed.data.language !== undefined) {
      update["preferences.language"] = parsed.data.language;
    }
    if (parsed.data.theme !== undefined) {
      update["preferences.theme"] = parsed.data.theme;
    }
    if (parsed.data.lockEnglishPosters !== undefined) {
      update["preferences.lockEnglishPosters"] = parsed.data.lockEnglishPosters;
    }
    if (parsed.data.name !== undefined) {
      update.name = parsed.data.name || null;
    }

    if (parsed.data.bio !== undefined) {
      update.bio = parsed.data.bio || null;
    }

    for (const [key, value] of Object.entries(parsed.data.episodes ?? {})) {
      update[`preferences.episodes.${key}`] = value;
    }

    await User.findByIdAndUpdate(userId, { $set: update });

    revalidatePath("/settings");
    revalidatePath("/");
    revalidatePath("/watchlist");
    revalidatePath("/progress");

    return { success: true };
  } catch (err) {
    console.error("updatePreferences error:", err);
    return { error: "Could not save settings" };
  }
}

export async function getUserPreferences() {
  const userId = await requireUserId();
  if (!userId) return null;

  await connectMongoose();

  const user = await User.findById(userId).lean();
  if (!user) return null;

  const trakt = user.trakt as
    | {
        connected?: boolean;
        username?: string | null;
      }
    | undefined;

  const preferences = (user.preferences ?? {}) as {
    language?: string;
    theme?: string;
    lockEnglishPosters?: boolean;
    episodes?: unknown;
  };

  return {
    name: (user.name as string | null) ?? null,
    username: user.username as string,
    email: user.email as string,
    bio: (user.bio as string | null) ?? null,
    image: (user.image as string | null) ?? null,
    preferences: {
      language: preferences.language ?? "en",
      theme: preferences.theme ?? "system",
      lockEnglishPosters: preferences.lockEnglishPosters ?? true,
      episodes: toEpisodePreferences(preferences.episodes),
      trakt: {
        connected: trakt?.connected ?? false,
        username: trakt?.username ?? null,
      },
    },
  };
}
