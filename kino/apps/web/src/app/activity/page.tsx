import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { FeedView } from "@/components/features/activity/feed-view";
import { AppNavbar } from "@/components/features/home/home-nav";
import {
  FEED_FILTERS,
  FEED_MAX_ITEMS,
  FEED_PAGE_SIZE,
  type FeedFilter,
} from "@/lib/social/constants";
import { getFeed } from "@/lib/social/feed";
import { getViewerId } from "@/lib/social/session";

type Props = {
  searchParams: Promise<{ filter?: string; n?: string }>;
};

export const metadata: Metadata = { title: "Kino", robots: { index: false, follow: false } };

export default async function ActivityPage({ searchParams }: Props) {
  const session = await auth();
  const viewerId = await getViewerId();
  if (!session?.user || !viewerId) redirect("/register");

  const params = await searchParams;
  const filter: FeedFilter = FEED_FILTERS.includes(params.filter as FeedFilter)
    ? (params.filter as FeedFilter)
    : "all";
  const limit = Math.min(
    Math.max(Math.trunc(Number(params.n)) || FEED_PAGE_SIZE, FEED_PAGE_SIZE),
    FEED_MAX_ITEMS,
  );
  const feed = await getFeed(viewerId, filter, limit);

  return (
    <div className='flex min-h-screen flex-col'>
      <AppNavbar user={session.user} />
      <main className='flex-1 pb-16'>
        <div className='mx-auto max-w-2xl px-4 pt-10 sm:px-6'>
          <FeedView
            filter={filter}
            items={feed.items}
            hiddenTypes={feed.hiddenTypes}
            following={feed.following}
            nextHref={
              feed.hasMore && limit < FEED_MAX_ITEMS
                ? `/activity?filter=${filter}&n=${limit + FEED_PAGE_SIZE}`
                : null
            }
          />
        </div>
      </main>
    </div>
  );
}
