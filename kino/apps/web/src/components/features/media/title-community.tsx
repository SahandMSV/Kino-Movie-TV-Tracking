import { getTitleCommunity } from "@/lib/social/community";
import type { TitleRef } from "@/lib/social/constants";
import { getViewerId } from "@/lib/social/session";
import { CommunityView } from "./community-view";

export async function TitleCommunity(title: TitleRef) {
  const viewerId = await getViewerId();
  const data = await getTitleCommunity(viewerId, title.tmdbId, title.mediaType);

  return <CommunityView title={title} data={data} />;
}
