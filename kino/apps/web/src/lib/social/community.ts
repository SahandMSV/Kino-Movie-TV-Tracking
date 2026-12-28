import "server-only";

import { List } from "@/lib/db/models/list";
import { Mute } from "@/lib/db/models/mute";
import { Review } from "@/lib/db/models/review";
import { User } from "@/lib/db/models/user";
import { WatchEntry } from "@/lib/db/models/watch-entry";
import { canDiscover, canView, getBlockedIds, getRelationships, privacyOf } from "./access";
import type { ListSummary, MediaType, PersonBrief, Visibility, WatchingNow } from "./constants";
import { toListSummary } from "./content";
import type { UserRecord } from "./queries";
import { visibleWatchingNow } from "./watching";

export type RatedPerson = PersonBrief & { rating: number | null };

export type TitleReview = {
  id: string;
  author: PersonBrief;
  body: string;
  rating: number | null;
  createdAt: string;
  spoiler: boolean;
};

export type TitleCommunityData = {
  signedIn: boolean;
  mine: {
    rating: number | null;
    review: { body: string; visibility: Visibility | null; spoiler: boolean } | null;
    watching: WatchingNow | null;
    lists: { id: string; name: string; contains: boolean }[];
  } | null;
  friends: RatedPerson[];
  raters: RatedPerson[];
  similar: RatedPerson[];
  reviews: TitleReview[];
  lists: ListSummary[];
};

export async function getTitleCommunity(
  viewerId: string | null,
  tmdbId: number,
  mediaType: MediaType,
): Promise<TitleCommunityData> {
  const [entries, reviews, lists, blocked, mutes, myEntry, me, myLists] = await Promise.all([
    WatchEntry.find({ tmdbId, mediaType, status: { $ne: "dropped" } })
      .sort({ updatedAt: -1 })
      .limit(500)
      .lean(),
    Review.find({ tmdbId, mediaType }).sort({ createdAt: -1 }).limit(200).lean(),
    List.find({ items: { $elemMatch: { tmdbId, mediaType } } })
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean(),
    viewerId ? getBlockedIds(viewerId) : Promise.resolve(new Set<string>()),
    viewerId ? Mute.find({ muterId: viewerId }).lean() : Promise.resolve([]),
    viewerId ? WatchEntry.findOne({ userId: viewerId, tmdbId, mediaType }).lean() : null,
    viewerId ? User.findById(viewerId).select("privacy watchingNow").lean<UserRecord>() : null,
    viewerId ? List.find({ userId: viewerId }).sort({ updatedAt: -1 }).lean() : Promise.resolve([]),
  ]);

  const mutedIds = new Set(mutes.map(m => String(m.mutedId)));
  const ids = [...new Set([...entries, ...reviews, ...lists].map(d => String(d.userId)))].filter(
    id => !blocked.has(id),
  );

  const [users, relationships] = await Promise.all([
    User.find({ _id: { $in: ids } })
      .select("username name image privacy")
      .lean<UserRecord[]>(),
    getRelationships(viewerId, ids, mutedIds),
  ]);

  const people = new Map(
    users.map(user => {
      const id = String(user._id);
      const person: PersonBrief = {
        id,
        username: user.username,
        name: user.name || user.username,
        image: user.image ?? null,
        relationship: relationships.get(id)!,
      };
      return [id, { person, privacy: privacyOf(user) }];
    }),
  );

  const visibleRatings = new Map<string, number>();
  const viewers: (RatedPerson & { watched: boolean })[] = [];

  for (const entry of entries) {
    const found = people.get(String(entry.userId));
    if (!found) continue;
    const { person, privacy } = found;
    if (!canView(person.relationship, privacy, "history", entry.visibility as Visibility | null)) {
      continue;
    }
    if (entry.rating) visibleRatings.set(person.id, entry.rating);

    const { isSelf, muted } = person.relationship;
    if (isSelf || muted || !canDiscover(person.relationship, privacy)) continue;
    viewers.push({ ...person, rating: entry.rating ?? null, watched: entry.status === "watched" });
  }

  const isFriend = (p: PersonBrief) =>
    p.relationship.following === "active" && p.relationship.followsYou;
  const strip = ({ watched: _watched, ...person }: RatedPerson & { watched: boolean }) => person;

  const friends = viewers.filter(p => p.watched && isFriend(p)).map(strip);
  const raters = viewers.filter(p => p.rating !== null && !isFriend(p)).map(strip);
  const myRating = (myEntry?.rating as number | null | undefined) ?? null;
  const similar =
    myRating === null
      ? []
      : viewers.filter(p => p.rating !== null && Math.abs(p.rating - myRating) <= 1).map(strip);

  const myReview = reviews.find(r => String(r.userId) === viewerId);

  return {
    signedIn: !!viewerId,
    mine:
      viewerId && me
        ? {
            rating: myRating,
            review: myReview
              ? {
                  body: myReview.body,
                  visibility: myReview.visibility ?? null,
                  spoiler: !!myReview.spoiler,
                }
              : null,
            watching:
              me.watchingNow?.tmdbId === tmdbId && me.watchingNow.mediaType === mediaType
                ? visibleWatchingNow(
                    me.watchingNow,
                    (await getRelationships(viewerId, [viewerId])).get(viewerId)!,
                    privacyOf(me),
                  )
                : null,
            lists: myLists.map(list => ({
              id: list._id.toString(),
              name: list.name,
              contains: list.items.some(i => i.tmdbId === tmdbId && i.mediaType === mediaType),
            })),
          }
        : null,
    friends: friends.slice(0, 12),
    raters: raters.slice(0, 12),
    similar: similar.slice(0, 12),
    reviews: reviews
      .flatMap(review => {
        const found = people.get(String(review.userId));
        if (!found) return [];
        const { person, privacy } = found;
        if (person.relationship.muted) return [];
        if (!canView(person.relationship, privacy, "reviews", review.visibility)) return [];
        return [
          {
            id: review._id.toString(),
            author: person,
            body: review.body,
            rating: visibleRatings.get(person.id) ?? null,
            createdAt: new Date(review.createdAt).toISOString(),
            spoiler: !person.relationship.isSelf && !!review.spoiler,
          },
        ];
      })
      .slice(0, 20),
    lists: lists
      .flatMap(list => {
        const found = people.get(String(list.userId));
        if (!found) return [];
        const { person, privacy } = found;
        if (person.relationship.muted || person.relationship.isSelf) return [];
        if (!canView(person.relationship, privacy, "lists", list.visibility)) return [];
        return [toListSummary(list, person)];
      })
      .map(({ owner, ...list }) => ({
        ...list,
        owner: { username: owner.username, name: owner.name },
      }))
      .slice(0, 8),
  };
}
