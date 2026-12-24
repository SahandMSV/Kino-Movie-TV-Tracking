import { auth } from "@/auth";
import { AppNavbar } from "@/components/features/home/home-nav";
import { ProfileHeader } from "@/components/features/social/profile-header";
import type { ProfileTab } from "@/lib/social/constants";
import type { Profile } from "@/lib/social/profile";
import { ProfileTabs } from "./profile-tabs";

type ProfileShellProps = {
  profile: Profile;
  tab: ProfileTab | null;
  children: React.ReactNode;
};

export async function ProfileShell({ profile, tab, children }: ProfileShellProps) {
  const session = await auth();

  return (
    <div className='flex min-h-screen flex-col'>
      <AppNavbar user={session?.user ?? null} />
      <main className='flex-1 pb-16'>
        <div className='mx-auto max-w-4xl space-y-6 px-4 pt-10 sm:px-6'>
          <ProfileHeader profile={profile} />
          {profile.connectionsVisible ? (
            <>
              <ProfileTabs username={profile.username} active={tab} />
              {children}
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
