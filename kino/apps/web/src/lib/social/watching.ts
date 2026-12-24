import { canView } from "./access";
import type { PrivacySettings, Relationship, TitleRef, Visibility, WatchingNow } from "./constants";

export type StoredWatchingNow = TitleRef & {
  startedAt: Date;
  expiresAt: Date;
  visibility?: Visibility | null;
};

export function visibleWatchingNow(
  status: StoredWatchingNow | null | undefined,
  relationship: Relationship,
  privacy: PrivacySettings,
): WatchingNow | null {
  if (!status || new Date(status.expiresAt).getTime() <= Date.now()) return null;
  if (!canView(relationship, privacy, "watchingNow", status.visibility)) return null;

  return {
    tmdbId: status.tmdbId,
    mediaType: status.mediaType,
    title: status.title,
    posterPath: status.posterPath ?? null,
    startedAt: new Date(status.startedAt).toISOString(),
    expiresAt: new Date(status.expiresAt).toISOString(),
    visibility: status.visibility ?? null,
  };
}
