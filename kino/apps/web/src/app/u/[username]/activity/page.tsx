import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActivityView } from "@/components/features/profile/activity-view";
import { ProfileShell } from "@/components/features/profile/profile-shell";
import { getProfileActivity } from "@/lib/social/content";
import { getProfileContext } from "@/lib/social/profile";

type Props = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ n?: string }>;
};

export const metadata: Metadata = { title: "Kino", robots: { index: false, follow: false } };

export default async function ProfileActivityPage({ params, searchParams }: Props) {
  const { username } = await params;
  const context = await getProfileContext(username);
  if (!context) notFound();

  const limit = Math.min(Math.max(Number((await searchParams).n) || 30, 30), 300);
  const { profile } = context;
  const activity = profile.connectionsVisible ? await getProfileActivity(context, limit) : null;

  return (
    <ProfileShell profile={profile} tab='activity'>
      {activity ? (
        <ActivityView
          items={activity.items}
          nextHref={
            activity.hasMore && limit < 300
              ? `/@${profile.username}/activity?n=${limit + 30}`
              : null
          }
        />
      ) : null}
    </ProfileShell>
  );
}
