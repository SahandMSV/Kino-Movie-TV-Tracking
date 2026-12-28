"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { User } from "@/lib/db/models/user";
import { ACTIVITY_TYPES, type ActivityType } from "@/lib/social/constants";
import { getViewerId } from "@/lib/social/session";

const hiddenSchema = z.array(z.enum(ACTIVITY_TYPES)).max(ACTIVITY_TYPES.length);

export async function setHiddenActivityTypes(types: ActivityType[]): Promise<{ error?: boolean }> {
  try {
    const viewerId = await getViewerId();
    const parsed = hiddenSchema.safeParse(types);
    if (!viewerId || !parsed.success) return { error: true };

    await User.updateOne(
      { _id: viewerId },
      { $set: { feedHiddenTypes: [...new Set(parsed.data)] } },
    );
    revalidatePath("/activity");
    return {};
  } catch (err) {
    console.error("setHiddenActivityTypes error:", err);
    return { error: true };
  }
}
