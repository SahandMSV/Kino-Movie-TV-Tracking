import "server-only";

import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";

export async function getViewerId(): Promise<string | null> {
  const session = await auth();
  await connectMongoose();
  return session?.user?.id ?? null;
}
