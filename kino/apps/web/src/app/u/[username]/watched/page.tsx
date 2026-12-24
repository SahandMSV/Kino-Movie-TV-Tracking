import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfileShell } from "@/components/features/profile/profile-shell";
import { WatchedView, type WatchedParams } from "@/components/features/profile/watched-view";
import { WATCHED_SORTS, WATCHED_TYPES } from "@/lib/social/constants";
import { getWatchedItems } from "@/lib/social/content";
import { getProfileContext } from "@/lib/social/profile";

type Props = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ type?: string; sort?: string; view?: string; q?: string; n?: string }>;
};

export const metadata: Metadata = { title: "Kino", robots: { index: false, follow: false } };

export default async function ProfileWatchedPage({ params, searchParams }: Props) {
  const { username } = await params;
  const context = await getProfileContext(username);
  if (!context) notFound();

  const search = await searchParams;
  const view: WatchedParams = {
    type: WATCHED_TYPES.find(v => v === search.type) ?? "all",
    sort: WATCHED_SORTS.find(v => v === search.sort) ?? "recent",
    view: search.view === "diary" ? "diary" : "grid",
    query: typeof search.q === "string" ? search.q.slice(0, 80) : "",
    limit: Math.min(Math.max(Number(search.n) || 60, 60), 600),
  };

  const { profile } = context;
  const result = profile.connectionsVisible
    ? await getWatchedItems(context, {
        ...view,
        sort: view.view === "diary" ? "recent" : view.sort,
      })
    : null;

  return (
    <ProfileShell profile={profile} tab='watched'>
      {result ? (
        <WatchedView
          username={profile.username}
          params={view}
          items={result.items}
          total={result.total}
          hasMore={result.hasMore && view.limit < 600}
        />
      ) : null}
    </ProfileShell>
  );
}
