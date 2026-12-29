export const GAP_MODES = ["ask", "only", "all"] as const;

export type GapMode = (typeof GAP_MODES)[number];

export type EpisodePreferences = {
  latestFirst: boolean;
  hideSpoilers: boolean;
  showRatings: boolean;
  gapMode: GapMode;
};

export type ShowPreferences = {
  absoluteNumbering: boolean;
  includeSpecials: boolean;
};

export function toEpisodePreferences(raw: unknown): EpisodePreferences {
  const value = (raw ?? {}) as Partial<EpisodePreferences>;
  return {
    latestFirst: value.latestFirst ?? false,
    hideSpoilers: value.hideSpoilers ?? true,
    showRatings: value.showRatings ?? true,
    gapMode: GAP_MODES.includes(value.gapMode as GapMode) ? (value.gapMode as GapMode) : "ask",
  };
}

export function toShowPreferences(raw: unknown): ShowPreferences {
  const value = (raw ?? {}) as Partial<ShowPreferences>;
  return {
    absoluteNumbering: value.absoluteNumbering ?? false,
    includeSpecials: value.includeSpecials ?? false,
  };
}
