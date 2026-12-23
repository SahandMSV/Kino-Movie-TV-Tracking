import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { AppNavbar } from "@/components/features/home/home-nav";
import { ProfileHeader } from "@/components/features/social/profile-header";
import { getProfile } from "@/lib/social/profile";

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
  const [session, profile] = await Promise.all([auth(), getProfile(username)]);
  if (!profile) notFound();

  return (
    <div className='flex min-h-screen flex-col'>
      <AppNavbar user={session?.user ?? null} />
      <main className='flex-1 pb-16'>
        <div className='mx-auto max-w-4xl px-4 pt-10 sm:px-6'>
          <ProfileHeader profile={profile} />
        </div>
      </main>
    </div>
  );
}
