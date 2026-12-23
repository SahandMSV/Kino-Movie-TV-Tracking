import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppNavbar } from "@/components/features/home/home-nav";
import { FriendsView } from "@/components/features/social/friends-view";
import { getPendingRequestCount } from "@/lib/actions/social";
import { FRIENDS_TABS, type FriendsTab } from "@/lib/social/constants";
import { getConnectionCounts } from "@/lib/social/queries";
import { getViewerId } from "@/lib/social/session";

type Props = {
  searchParams: Promise<{ tab?: string; q?: string }>;
};

export default async function FriendsPage({ searchParams }: Props) {
  const session = await auth();
  const viewerId = await getViewerId();
  if (!session?.user || !viewerId) redirect("/register");

  const { tab, q } = await searchParams;
  const activeTab: FriendsTab = FRIENDS_TABS.includes(tab as FriendsTab)
    ? (tab as FriendsTab)
    : "friends";

  const [counts, requests] = await Promise.all([
    getConnectionCounts(viewerId),
    getPendingRequestCount(),
  ]);

  return (
    <div className='flex min-h-screen flex-col'>
      <AppNavbar user={session.user} />
      <main className='flex-1 pb-16'>
        <div className='mx-auto max-w-3xl px-4 pt-10 sm:px-6'>
          <FriendsView
            tab={activeTab}
            query={typeof q === "string" ? q.slice(0, 80) : ""}
            counts={{ ...counts, requests }}
          />
        </div>
      </main>
    </div>
  );
}
