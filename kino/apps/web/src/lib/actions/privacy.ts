"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Block } from "@/lib/db/models/block";
import { Follow } from "@/lib/db/models/follow";
import { Mute } from "@/lib/db/models/mute";
import { User } from "@/lib/db/models/user";
import { WatchEntry } from "@/lib/db/models/watch-entry";
import { privacyOf, type EntryKind } from "@/lib/social/access";
import {
  PRIVACY_RESOURCES,
  STAT_KEYS,
  VISIBILITIES,
  type PrivacySettings,
  type StatVisibility,
  type Visibility,
} from "@/lib/social/constants";
import type { UserRecord } from "@/lib/social/queries";
import { getViewerId } from "@/lib/social/session";

const visibilitySchema = z.enum(VISIBILITIES);

const privacySchema = z
  .object({
    isPrivate: z.boolean(),
    searchEngineIndexing: z.boolean(),
    ...(Object.fromEntries(
      PRIVACY_RESOURCES.map(resource => [resource, visibilitySchema]),
    ) as Record<(typeof PRIVACY_RESOURCES)[number], typeof visibilitySchema>),
  })
  .partial();

const entrySchema = z.object({
  tmdbId: z.number().int().positive(),
  mediaType: z.enum(["movie", "tv"]),
});

type ListedAccount = { id: string; username: string; name: string; image: string | null };

async function accountsFor(ids: string[]): Promise<ListedAccount[]> {
  const users = await User.find({ _id: { $in: ids } })
    .select("username name image")
    .sort({ username: 1 })
    .lean<UserRecord[]>();
  return users.map(u => ({
    id: String(u._id),
    username: u.username,
    name: u.name || u.username,
    image: u.image ?? null,
  }));
}

export async function getPrivacyPageData() {
  const viewerId = await getViewerId();
  if (!viewerId) return null;

  const user = await User.findById(viewerId).select("privacy statVisibility").lean();
  if (!user) return null;

  const [mutes, blocks] = await Promise.all([
    Mute.find({ muterId: viewerId }).lean(),
    Block.find({ blockerId: viewerId }).lean(),
  ]);
  const settings = privacyOf(user);

  return {
    settings: {
      isPrivate: settings.isPrivate,
      searchEngineIndexing: settings.searchEngineIndexing,
      ...(Object.fromEntries(PRIVACY_RESOURCES.map(r => [r, settings[r]])) as Record<
        (typeof PRIVACY_RESOURCES)[number],
        Visibility
      >),
    } satisfies PrivacySettings,
    statVisibility: Object.fromEntries(
      STAT_KEYS.map(key => [
        key,
        (user.statVisibility as StatVisibility | undefined)?.[key] ?? null,
      ]),
    ) as StatVisibility,
    muted: await accountsFor(mutes.map(m => String(m.mutedId))),
    blocked: await accountsFor(blocks.map(b => String(b.blockedId))),
  };
}

export async function updatePrivacySettings(
  input: z.input<typeof privacySchema>,
): Promise<{ error?: boolean }> {
  const viewerId = await getViewerId();
  const parsed = privacySchema.safeParse(input);
  if (!viewerId || !parsed.success) return { error: true };

  try {
    const update = Object.fromEntries(
      Object.entries(parsed.data).map(([key, value]) => [`privacy.${key}`, value]),
    );
    await User.updateOne({ _id: viewerId }, { $set: update });

    if (parsed.data.isPrivate === false) {
      await Follow.updateMany(
        { followingId: viewerId, status: "pending" },
        { $set: { status: "active", acceptedAt: new Date() } },
      );
    }

    revalidatePath("/", "layout");
    return {};
  } catch (err) {
    console.error("updatePrivacySettings error:", err);
    return { error: true };
  }
}

export async function getEntryVisibility(
  input: z.input<typeof entrySchema>,
): Promise<{ visibility: Visibility | null; accountDefault: Visibility } | null> {
  const viewerId = await getViewerId();
  const parsed = entrySchema.safeParse(input);
  if (!viewerId || !parsed.success) return null;

  const [entry, user] = await Promise.all([
    WatchEntry.findOne({ userId: viewerId, ...parsed.data }).lean(),
    User.findById(viewerId).select("privacy").lean(),
  ]);
  if (!entry || !user || entry.status === "dropped") return null;

  const kind: EntryKind =
    entry.status === "watched"
      ? "history"
      : entry.mediaType === "tv" && entry.watchedEpisodes?.length
        ? "progress"
        : "watchlist";

  return {
    visibility: (entry.visibility as Visibility | null) ?? null,
    accountDefault: privacyOf(user)[kind],
  };
}

export async function setEntryVisibility(
  input: z.input<typeof entrySchema> & { visibility: Visibility | null },
): Promise<{ error?: boolean }> {
  const viewerId = await getViewerId();
  const parsed = entrySchema.extend({ visibility: visibilitySchema.nullable() }).safeParse(input);
  if (!viewerId || !parsed.success) return { error: true };

  const { tmdbId, mediaType, visibility } = parsed.data;

  try {
    const result = await WatchEntry.updateOne(
      { userId: viewerId, tmdbId, mediaType },
      { $set: { visibility } },
      { timestamps: false },
    );
    if (!result.matchedCount) return { error: true };

    revalidatePath("/", "layout");
    return {};
  } catch (err) {
    console.error("setEntryVisibility error:", err);
    return { error: true };
  }
}
