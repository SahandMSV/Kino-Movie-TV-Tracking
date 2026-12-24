import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfileShell } from "@/components/features/profile/profile-shell";
import { StatsView } from "@/components/features/profile/stats-view";
import { getProfileContext } from "@/lib/social/profile";
import { getProfileStats } from "@/lib/social/stats";

type Props = {
  params: Promise<{ username: string }>;
};

export const metadata: Metadata = { title: "Kino", robots: { index: false, follow: false } };

export default async function ProfileStatsPage({ params }: Props) {
  const { username } = await params;
  const context = await getProfileContext(username);
  if (!context) notFound();

  const { profile } = context;
  const stats = profile.connectionsVisible ? await getProfileStats(context) : null;

  return (
    <ProfileShell profile={profile} tab='stats'>
      {stats ? <StatsView stats={stats} /> : null}
    </ProfileShell>
  );
}
