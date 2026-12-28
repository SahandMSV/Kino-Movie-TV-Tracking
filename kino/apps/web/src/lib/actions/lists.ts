"use server";

import { revalidatePath } from "next/cache";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { List } from "@/lib/db/models/list";
import { recordListActivity, removeListActivity } from "@/lib/social/activity";
import { MAX_LIST_ITEMS, VISIBILITIES, type TitleRef } from "@/lib/social/constants";
import { titleSchema } from "@/lib/social/schemas";
import { getViewerId } from "@/lib/social/session";

export type ListActionResult = { error?: boolean; id?: string };

const idSchema = z.string().refine(value => isValidObjectId(value));

const detailsSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).default(""),
  visibility: z.enum(VISIBILITIES).nullable().default(null),
  featured: z.boolean().default(false),
});

async function run(
  operation: (viewerId: string) => Promise<ListActionResult>,
): Promise<ListActionResult> {
  try {
    const viewerId = await getViewerId();
    if (!viewerId) return { error: true };
    const result = await operation(viewerId);
    revalidatePath("/", "layout");
    return result;
  } catch (err) {
    console.error("List action error:", err);
    return { error: true };
  }
}

export async function createList(
  input: z.input<typeof detailsSchema> & { item?: TitleRef },
): Promise<ListActionResult> {
  return run(async viewerId => {
    const parsed = detailsSchema.extend({ item: titleSchema.optional() }).safeParse(input);
    if (!parsed.success) return { error: true };

    const { item, description, ...data } = parsed.data;
    const list = await List.create({
      ...data,
      description: description || null,
      userId: viewerId,
      items: item ? [item] : [],
    });
    await recordListActivity(viewerId, list._id.toString());
    return { id: list._id.toString() };
  });
}

export async function updateList(
  id: string,
  input: z.input<typeof detailsSchema>,
): Promise<ListActionResult> {
  return run(async viewerId => {
    const listId = idSchema.safeParse(id);
    const parsed = detailsSchema.safeParse(input);
    if (!listId.success || !parsed.success) return { error: true };

    const { description, ...data } = parsed.data;
    const result = await List.updateOne(
      { _id: listId.data, userId: viewerId },
      { $set: { ...data, description: description || null } },
    );
    return { error: !result.matchedCount };
  });
}

export async function deleteList(id: string): Promise<ListActionResult> {
  return run(async viewerId => {
    const listId = idSchema.safeParse(id);
    if (!listId.success) return { error: true };
    const result = await List.deleteOne({ _id: listId.data, userId: viewerId });
    if (result.deletedCount) await removeListActivity(viewerId, listId.data);
    return { error: !result.deletedCount };
  });
}

export async function setListItem(
  id: string,
  item: TitleRef,
  included: boolean,
): Promise<ListActionResult> {
  return run(async viewerId => {
    const listId = idSchema.safeParse(id);
    const parsed = titleSchema.safeParse(item);
    if (!listId.success || !parsed.success) return { error: true };

    const list = await List.findOne({ _id: listId.data, userId: viewerId });
    if (!list) return { error: true };

    const { tmdbId, mediaType } = parsed.data;
    const others = list.items.filter(i => i.tmdbId !== tmdbId || i.mediaType !== mediaType);
    const exists = others.length !== list.items.length;

    if (included && !exists) {
      if (list.items.length >= MAX_LIST_ITEMS) return { error: true };
      list.items.push(parsed.data);
    } else if (!included && exists) {
      list.set("items", others);
    }

    await list.save();
    return {};
  });
}
