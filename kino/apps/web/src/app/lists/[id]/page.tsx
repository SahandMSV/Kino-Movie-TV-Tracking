import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isValidObjectId } from "mongoose";
import { auth } from "@/auth";
import { AppNavbar } from "@/components/features/home/home-nav";
import { ListDetail } from "@/components/features/lists/list-detail";
import { List } from "@/lib/db/models/list";
import { User } from "@/lib/db/models/user";
import { canView } from "@/lib/social/access";
import { titleRef } from "@/lib/social/content";
import { getProfileContext } from "@/lib/social/profile";
import { getViewerId } from "@/lib/social/session";

type Props = {
  params: Promise<{ id: string }>;
};

export const metadata: Metadata = { title: "Kino", robots: { index: false, follow: false } };

export default async function ListPage({ params }: Props) {
  const { id } = await params;
  await getViewerId();
  if (!isValidObjectId(id)) notFound();

  const list = await List.findById(id).lean();
  if (!list) notFound();

  const owner = await User.findById(list.userId).select("username").lean<{ username: string }>();
  const context = owner ? await getProfileContext(owner.username) : null;
  if (!context) notFound();

  const { profile, privacy } = context;
  if (!canView(profile.relationship, privacy, "lists", list.visibility)) notFound();

  const session = await auth();

  return (
    <div className='flex min-h-screen flex-col'>
      <AppNavbar user={session?.user ?? null} />
      <main className='flex-1 pb-16'>
        <div className='mx-auto max-w-4xl px-4 pt-10 sm:px-6'>
          <ListDetail
            list={{
              id,
              name: list.name,
              description: list.description ?? null,
              visibility: list.visibility ?? null,
              featured: list.featured,
              items: list.items.map(titleRef),
            }}
            owner={{
              id: profile.id,
              username: profile.username,
              name: profile.name,
              image: profile.image,
              relationship: profile.relationship,
            }}
          />
        </div>
      </main>
    </div>
  );
}
