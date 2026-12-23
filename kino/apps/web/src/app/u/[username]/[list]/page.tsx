import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppNavbar } from "@/components/features/home/home-nav";
import { ProfileConnections } from "@/components/features/social/profile-connections";
import { PROFILE_LISTS, type ProfileList } from "@/lib/social/constants";
import { getProfile } from "@/lib/social/profile";

type Props = {
  params: Promise<{ username: string; list: string }>;
};

export const metadata: Metadata = {
  title: "Kino",
  robots: { index: false, follow: false },
};

export default async function ProfileListPage({ params }: Props) {
  const { username, list } = await params;
  if (!PROFILE_LISTS.includes(list as ProfileList)) notFound();

  const session = await auth();
  if (!session?.user) redirect("/register");

  const profile = await getProfile(username);
  if (!profile || !profile.connectionsVisible) notFound();

  return (
    <div className='flex min-h-screen flex-col'>
      <AppNavbar user={session.user} />
      <main className='flex-1 pb-16'>
        <div className='mx-auto max-w-3xl px-4 pt-10 sm:px-6'>
          <ProfileConnections username={profile.username} list={list as ProfileList} />
        </div>
      </main>
    </div>
  );
}
