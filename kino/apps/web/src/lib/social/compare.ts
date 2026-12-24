import "server-only";

import { WatchEntry } from "@/lib/db/models/watch-entry";
import { User } from "@/lib/db/models/user";
import { getTitleMeta, titleKey } from "@/lib/tmdb/meta";
import { canView, privacyOf, reverseRelationship, visibleEntryFilter } from "./access";
import type { StatVisibility, TitleRef } from "./constants";
import { titleRef, type StoredEntry } from "./content";
import type { ProfileContext } from "./profile";
import { getTopGenres } from "./stats";

const MIN_SAMPLE = 5;

export type Comparison = {
  favorites: TitleRef[];
  rated: (TitleRef & { mine: number; theirs: number })[];
  averageDifference: number | null;
  genres: string[];
  watchlist: TitleRef[];
};

export async function getComparison(context: ProfileContext): Promise<Comparison | null> {
  const viewerId = context.viewerId;
  const { relationship, id } = context.profile;
  if (!viewerId || relationship.isSelf || !context.profile.connectionsVisible) return null;

  const viewer = await User.findById(viewerId).select("privacy favorites statVisibility").lean<{
    privacy?: object;
    favorites?: TitleRef[];
    statVisibility?: StatVisibility;
  }>();
  if (!viewer) return null;

  const sides = [
    {
      userId: viewerId,
      privacy: privacyOf(viewer),
      relationship: reverseRelationship(relationship),
      favorites: viewer.favorites ?? [],
      statVisibility: viewer.statVisibility,
    },
    {
      userId: id,
      privacy: context.privacy,
      relationship,
      favorites: context.record.favorites ?? [],
      statVisibility: context.record.statVisibility,
    },
  ];

  const load = async (side: (typeof sides)[number], kind: "history" | "watchlist") => {
    const filter = visibleEntryFilter(side.relationship, side.privacy, kind);
    return filter ? WatchEntry.find({ userId: side.userId, ...filter }).lean<StoredEntry[]>() : [];
  };

  const [[mine, theirs], [myList, theirList]] = await Promise.all([
    Promise.all(sides.map(side => load(side, "history"))),
    Promise.all(sides.map(side => load(side, "watchlist"))),
  ]);

  const favoritesShared = sides.every(s => canView(s.relationship, s.privacy, "profileInfo"));
  const theirFavorites = new Set(sides[1].favorites.map(titleKey));
  const favorites = favoritesShared
    ? sides[0].favorites.filter(f => theirFavorites.has(titleKey(f))).map(titleRef)
    : [];

  const theirRatings = new Map(theirs.map(e => [titleKey(e), e.rating]));
  const rated = mine
    .flatMap(entry => {
      const other = theirRatings.get(titleKey(entry));
      return entry.rating && other
        ? [{ ...titleRef(entry as TitleRef), mine: entry.rating, theirs: other }]
        : [];
    })
    .sort((a, b) => Math.abs(b.mine - b.theirs) - Math.abs(a.mine - a.theirs));

  const genresShared = sides.every(s =>
    canView(s.relationship, s.privacy, "stats", s.statVisibility?.genres),
  );
  let genres: string[] = [];
  if (genresShared && mine.length && theirs.length) {
    await getTitleMeta([...mine, ...theirs]);
    const [a, b] = await Promise.all([getTopGenres(mine), getTopGenres(theirs)]);
    genres = a.filter(genre => b.includes(genre));
  }

  const theirWatchlist = new Set(theirList.map(titleKey));

  return {
    favorites,
    rated: rated.slice(0, 30),
    averageDifference:
      rated.length >= MIN_SAMPLE
        ? rated.reduce((sum, r) => sum + Math.abs(r.mine - r.theirs), 0) / rated.length
        : null,
    genres,
    watchlist: myList
      .filter(e => theirWatchlist.has(titleKey(e)))
      .slice(0, 24)
      .map(e => titleRef(e as TitleRef)),
  };
}
