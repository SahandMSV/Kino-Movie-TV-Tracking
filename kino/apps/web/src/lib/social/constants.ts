export const VISIBILITIES = ["public", "followers", "private"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const PRIVACY_RESOURCES = [
  "discoverability",
  "profileInfo",
  "history",
  "watchlist",
  "stats",
  "reviews",
  "lists",
  "progress",
  "watchingNow",
] as const;
export type PrivacyResource = (typeof PRIVACY_RESOURCES)[number];

export type PrivacyDefaults = Record<PrivacyResource, Visibility>;

export type PrivacySettings = PrivacyDefaults & {
  isPrivate: boolean;
  searchEngineIndexing: boolean;
};

export const DEFAULT_PRIVACY: PrivacySettings = {
  isPrivate: false,
  searchEngineIndexing: false,
  discoverability: "public",
  profileInfo: "public",
  history: "followers",
  watchlist: "private",
  stats: "followers",
  reviews: "public",
  lists: "public",
  progress: "private",
  watchingNow: "private",
};

export const STAT_KEYS = [
  "movies",
  "shows",
  "episodes",
  "watchTime",
  "averageRating",
  "distribution",
  "genres",
  "decades",
  "languages",
  "actors",
  "directors",
  "patterns",
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type StatVisibility = Partial<Record<StatKey, Visibility | null>>;

export const MAX_FAVORITES = 6;
export const MAX_LIST_ITEMS = 500;
export const WATCHING_NOW_HOURS = 4;

export type MediaType = "movie" | "tv";

export type TitleRef = {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
};

export type WatchingNow = TitleRef & {
  startedAt: string;
  expiresAt: string;
  visibility: Visibility | null;
};

export const ACTIVITY_TYPES = [
  "watched",
  "completed",
  "episodes",
  "rated",
  "review",
  "list",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const FEED_FILTERS = ["all", "watching", "ratings", "lists"] as const;
export type FeedFilter = (typeof FEED_FILTERS)[number];

export const FEED_FILTER_TYPES: Record<FeedFilter, readonly ActivityType[]> = {
  all: ACTIVITY_TYPES,
  watching: ["watched", "completed", "episodes"],
  ratings: ["rated", "review"],
  lists: ["list"],
};

export const FEED_PAGE_SIZE = 20;
export const FEED_MAX_ITEMS = 300;

export type ActivityItem = TitleRef & {
  key: string;
  type: ActivityType;
  at: string;
  href: string;
  rating: number | null;
  count: number;
  season: number | null;
  episode: number | null;
  excerpt: string | null;
  spoiler: boolean;
  episodeHidden: boolean;
};

export type FeedItem = ActivityItem & {
  actor: { id: string; username: string; name: string; image: string | null };
  canSave: boolean;
};

export type WatchedItem = TitleRef & {
  key: string;
  at: string | null;
  rating: number | null;
  season: number | null;
  episode: number | null;
  episodeHidden?: boolean;
};

export type ListSummary = {
  id: string;
  name: string;
  description: string | null;
  count: number;
  featured: boolean;
  posters: (string | null)[];
  owner: { username: string; name: string };
};

export type PersonBrief = {
  id: string;
  username: string;
  name: string;
  image: string | null;
  relationship: Relationship;
};

export type ProfileStats = {
  visible: StatKey[];
  pending: number;
  movies: number;
  shows: number;
  episodes: number;
  watchTime: number;
  averageRating: number | null;
  ratingCount: number;
  distribution: number[];
  genres: { label: string; count: number }[];
  decades: { label: string; count: number }[];
  languages: { label: string; count: number }[];
  countries: { label: string; count: number }[];
  actors: { id: number; label: string; count: number }[];
  directors: { id: number; label: string; count: number }[];
  patterns: { label: string; count: number }[];
};

export const PROFILE_TABS = ["overview", "activity", "watched", "lists", "stats"] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

export const WATCHED_TYPES = ["all", "movie", "tv", "episodes"] as const;
export type WatchedType = (typeof WATCHED_TYPES)[number];
export const WATCHED_SORTS = ["recent", "rating", "title"] as const;
export type WatchedSort = (typeof WATCHED_SORTS)[number];

export const CONNECTION_LISTS = [
  "friends",
  "following",
  "followers",
  "incoming",
  "outgoing",
  "mutual",
  "search",
] as const;
export type ConnectionList = (typeof CONNECTION_LISTS)[number];

export const PROFILE_LISTS = ["friends", "following", "followers", "mutual"] as const;
export type ProfileList = (typeof PROFILE_LISTS)[number];

export const FRIENDS_TABS = ["friends", "following", "followers", "requests", "find"] as const;
export type FriendsTab = (typeof FRIENDS_TABS)[number];

export const PEOPLE_SORTS = ["recent", "name", "username"] as const;
export type PeopleSort = (typeof PEOPLE_SORTS)[number];

export type Relationship = {
  isSelf: boolean;
  following: "none" | "requested" | "active";
  followsYou: boolean;
  requestedYou: boolean;
  muted: boolean;
};

export type PersonActivity =
  | { kind: "watching"; title: string; href: string }
  | {
      kind: "progress";
      title: string;
      href: string;
      season: number | null;
      episode: number | null;
      episodeHidden: boolean;
    }
  | { kind: "history"; title: string; href: string };

export type Person = {
  id: string;
  username: string;
  name: string;
  image: string | null;
  isPrivate: boolean;
  relationship: Relationship;
  mutualCount: number;
  activity: PersonActivity | null;
};
