import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OverviewView } from "@/components/features/profile/overview-view";
import { ProfileShell } from "@/components/features/profile/profile-shell";
import { canView } from "@/lib/social/access";
import {
  getCurrentlyWatching,
  getProfileActivity,
  getVisibleLists,
  titleRef,
} from "@/lib/social/content";
import { getProfile, getProfileContext } from "@/lib/social/profile";
import { getProfileStats } from "@/lib/social/stats";
import { visibleWatchingNow } from "@/lib/social/watching";

type Props = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfile(username);

  if (!profile) return { title: "Kino", robots: { index: false, follow: false } };

  return {
    title: `${profile.name} (@${profile.username}) · Kino`,
    robots: { index: profile.indexable, follow: profile.indexable },
  };
}

export default async function ProfilePage({ params }: Props) {
  const { username } = await params;
  const context = await getProfileContext(username);
  if (!context) notFound();

  const { profile, privacy, record } = context;

  if (!profile.connectionsVisible) {
    return (
      <ProfileShell profile={profile} tab='overview'>
        {null}
      </ProfileShell>
    );
  }

  const [currentlyWatching, activity, stats, lists] = await Promise.all([
    getCurrentlyWatching(context),
    getProfileActivity(context, 5),
    getProfileStats(context, ["movies", "shows", "episodes", "watchTime", "averageRating"]),
    getVisibleLists(context),
  ]);

  return (
    <ProfileShell profile={profile} tab='overview'>
      <OverviewView
        username={profile.username}
        isSelf={profile.relationship.isSelf}
        favorites={
          canView(profile.relationship, privacy, "profileInfo")
            ? (record.favorites ?? []).map(titleRef)
            : []
        }
        watchingNow={visibleWatchingNow(record.watchingNow, profile.relationship, privacy)}
        currentlyWatching={currentlyWatching}
        activity={activity.items}
        stats={stats}
        lists={lists.filter(list => list.featured)}
      />
    </ProfileShell>
  );
}
