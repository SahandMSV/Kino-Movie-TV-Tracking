import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListsView } from "@/components/features/profile/lists-view";
import { ProfileShell } from "@/components/features/profile/profile-shell";
import { getVisibleLists } from "@/lib/social/content";
import { getProfileContext } from "@/lib/social/profile";

type Props = {
  params: Promise<{ username: string }>;
};

export const metadata: Metadata = { title: "Kino", robots: { index: false, follow: false } };

export default async function ProfileListsPage({ params }: Props) {
  const { username } = await params;
  const context = await getProfileContext(username);
  if (!context) notFound();

  const { profile } = context;
  const lists = profile.connectionsVisible ? await getVisibleLists(context) : [];

  return (
    <ProfileShell profile={profile} tab='lists'>
      <ListsView lists={lists} isSelf={profile.relationship.isSelf} />
    </ProfileShell>
  );
}
