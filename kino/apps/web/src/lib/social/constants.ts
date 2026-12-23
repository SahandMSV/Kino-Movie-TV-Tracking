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
  | { kind: "progress"; title: string; href: string; season: number; episode: number }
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
