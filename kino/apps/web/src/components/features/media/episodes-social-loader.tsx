import { EpisodesSocial } from "@/components/features/media/episodes-social";
import { getShowFollowersWatched } from "@/lib/social/show-watchers";

export async function EpisodesSocialLoader({
  viewerId,
  tmdbId,
}: {
  viewerId: string | null;
  tmdbId: number;
}) {
  const people = await getShowFollowersWatched(viewerId, tmdbId).catch(() => []);
  return <EpisodesSocial people={people} />;
}
