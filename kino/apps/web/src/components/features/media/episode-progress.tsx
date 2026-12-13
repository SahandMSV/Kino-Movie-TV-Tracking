"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowDownNarrowWide,
  ArrowUpNarrowWide,
  Check,
  ChevronDown,
  Hash,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { useTranslate } from "@tolgee/react";
import { Button } from "@/components/ui/button";
import { MediaImage } from "@/components/common/media-image";
import {
  SeasonStrip,
  getSeasonState,
  type SeasonChipData,
} from "@/components/features/media/season-strip";
import { usePersistedBoolean } from "@/hooks/use-persisted-boolean";
import { posterUrl } from "@/lib/tmdb/config";
import { buildAbsoluteOffsets, displayEpisodeNumber } from "@/lib/tmdb/episode-numbering";
import { formatRuntime } from "@/lib/tmdb/format";
import { getTvSeasonAction } from "@/lib/actions/tv-season";
import { setEpisodeWatched, setSeasonWatched, setShowWatched } from "@/lib/actions/tracking";
import type { TvSeasonSummary, TvSeasonDetail, TvEpisode } from "@/lib/tmdb/details";
import type { WatchedEpisode } from "@/lib/db/models/watch-entry";
import { cn } from "@/lib/utils";

type EpisodeProgressProps = {
  tmdbId: number;
  title: string;
  posterPath?: string | null;
  seasons: TvSeasonSummary[];
  initialWatched?: WatchedEpisode[];
};

type SeasonCache = Record<number, TvSeasonDetail>;

const epKey = (season: number, episode: number) => `${season}:${episode}`;
const epDomId = (season: number, episode: number) => `kino-ep-${season}-${episode}`;

function formatAirDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/** Episode numbers of a season: real data when loaded, otherwise 1..episode_count. */
function seasonEpisodeNumbers(season: TvSeasonSummary, cache: SeasonCache): number[] {
  const detail = cache[season.season_number];
  if (detail) return detail.episodes.map(e => e.episode_number);
  return Array.from({ length: season.episode_count ?? 0 }, (_, i) => i + 1);
}

/**
 * Single place where progress is derived. Episode keys are the only stored truth; season
 * and show numbers are always computed from them.
 */
function buildStats(seasons: TvSeasonSummary[], watched: Set<string>, cache: SeasonCache) {
  const perSeason: Record<number, { watched: number; total: number }> = {};
  let total = 0;
  let done = 0;
  let specialsTotal = 0;
  let regularSeasons = 0;
  let completedSeasons = 0;

  for (const season of seasons) {
    const numbers = seasonEpisodeNumbers(season, cache);
    const seasonTotal = numbers.length;
    let seasonDone = 0;
    for (const n of numbers) if (watched.has(epKey(season.season_number, n))) seasonDone += 1;

    perSeason[season.season_number] = { watched: seasonDone, total: seasonTotal };
    total += seasonTotal;
    done += seasonDone;

    if (season.season_number === 0) {
      specialsTotal += seasonTotal;
    } else if (seasonTotal > 0) {
      // Announced seasons without episodes yet can't be completed, so they're not counted.
      regularSeasons += 1;
      if (seasonDone >= seasonTotal) completedSeasons += 1;
    }
  }

  return {
    perSeason,
    total,
    watched: done,
    specialsTotal,
    regularSeasons,
    completedSeasons,
    percent: total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0,
    isComplete: total > 0 && done >= total,
  };
}

export function EpisodeProgress({
  tmdbId,
  title,
  posterPath,
  seasons,
  initialWatched = [],
}: EpisodeProgressProps) {
  const { t } = useTranslate();

  /* ───────────────────────── state ───────────────────────── */

  const [watched, setWatchedState] = useState<Set<string>>(
    () => new Set(initialWatched.map(e => epKey(e.season, e.episode))),
  );
  const watchedRef = useRef(watched);
  const commitWatched = useCallback((next: Set<string>) => {
    watchedRef.current = next;
    setWatchedState(next);
  }, []);

  const [selected, setSelected] = useState<number | null>(null);
  const [seasonCache, setSeasonCache] = useState<SeasonCache>({});
  // Mirrors the cache so async handlers always see freshly loaded seasons.
  const cacheRef = useRef<SeasonCache>({});
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const requested = useRef(new Set<number>());

  const [busySeason, setBusySeason] = useState<number | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);

  // View preferences (independent of progress; never reset by tracking changes).
  const [newestSeasonFirst, setNewestSeasonFirst] = usePersistedBoolean(
    "kino:episodes:latest-first",
    false,
  );
  const [absoluteNumbering, setAbsoluteNumbering] = usePersistedBoolean(
    "kino:episodes:absolute",
    false,
  );
  const [episodesDescending, setEpisodesDescending] = usePersistedBoolean(
    "kino:episodes:desc",
    false,
  );

  const regularSeasons = useMemo(
    () =>
      [...seasons]
        .filter(s => s.season_number > 0)
        .sort((a, b) => a.season_number - b.season_number),
    [seasons],
  );
  const specials = useMemo(() => seasons.find(s => s.season_number === 0) ?? null, [seasons]);
  const orderedSeasons = useMemo(
    () => [...regularSeasons, ...(specials ? [specials] : [])],
    [regularSeasons, specials],
  );
  const absoluteOffsets = useMemo(() => buildAbsoluteOffsets(seasons), [seasons]);

  // Groups in the "All episodes" view that are expanded. Start with the next unfinished season.
  const [openGroups, setOpenGroups] = useState<Set<number>>(() => {
    const first = regularSeasons.find(
      s => (s.episode_count ?? 0) > initialWatched.filter(e => e.season === s.season_number).length,
    );
    const fallback = first ?? regularSeasons[0] ?? specials;
    return new Set(fallback ? [fallback.season_number] : []);
  });

  /* ───────────────────── season data loading ───────────────────── */

  const loadSeason = useCallback(
    async (seasonNumber: number): Promise<TvSeasonDetail | null> => {
      const cached = cacheRef.current[seasonNumber];
      if (cached) return cached;
      const res = await getTvSeasonAction(tmdbId, seasonNumber);
      if (!res.success || !res.data) {
        setFailed(prev => new Set(prev).add(seasonNumber));
        return null;
      }
      const data = res.data;
      setFailed(prev => {
        if (!prev.has(seasonNumber)) return prev;
        const next = new Set(prev);
        next.delete(seasonNumber);
        return next;
      });
      cacheRef.current = { ...cacheRef.current, [seasonNumber]: data };
      setSeasonCache(cacheRef.current);
      return data;
    },
    [tmdbId],
  );

  // The guide is persistent, so every season is needed up front.
  useEffect(() => {
    for (const s of seasons) {
      if (requested.current.has(s.season_number)) continue;
      requested.current.add(s.season_number);
      void loadSeason(s.season_number);
    }
  }, [seasons, loadSeason]);

  const retryLoad = () => {
    for (const s of seasons) {
      if (cacheRef.current[s.season_number]) continue;
      void loadSeason(s.season_number);
    }
  };

  /* ───────────────────────── derived ───────────────────────── */

  const stats = useMemo(
    () => buildStats(seasons, watched, seasonCache),
    [seasons, watched, seasonCache],
  );

  const statsFor = (n: number) => stats.perSeason[n] ?? { watched: 0, total: 0 };

  const chips: SeasonChipData[] = [
    ...(newestSeasonFirst ? [...regularSeasons].reverse() : regularSeasons).map(s => ({
      number: s.season_number,
      posterPath: s.poster_path ?? posterPath,
      isSpecial: false,
      ...statsFor(s.season_number),
    })),
    ...(specials
      ? [
          {
            number: 0,
            posterPath: specials.poster_path ?? posterPath,
            isSpecial: true,
            ...statsFor(0),
          },
        ]
      : []),
  ];

  const seasonLabel = (n: number) =>
    n === 0 ? t("episodes.specials", "Specials") : t("episodes.season_label", { number: n });

  /** First unwatched episode in the current scope, in chronological order. */
  const nextUnwatched = useMemo(() => {
    const scope =
      selected === null ? orderedSeasons : orderedSeasons.filter(s => s.season_number === selected);
    for (const s of scope) {
      const detail = seasonCache[s.season_number];
      if (!detail) continue;
      for (const ep of detail.episodes) {
        if (!watched.has(epKey(s.season_number, ep.episode_number))) {
          return { season: s.season_number, episode: ep.episode_number };
        }
      }
    }
    return null;
  }, [selected, orderedSeasons, seasonCache, watched]);

  /* ─────────────────── persistence (optimistic + queue) ─────────────────── */

  // Writes are sent one at a time so quick consecutive clicks can't race on the server.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);

  const enqueue = (task: () => Promise<void>) => {
    pending.current += 1;
    queue.current = queue.current
      .then(task)
      .catch(() => undefined)
      .finally(() => {
        pending.current -= 1;
      });
  };

  const failMessage = (error: string | undefined) =>
    `${error ?? t("episodes.save_error", "Could not save your progress")}. ${t(
      "episodes.change_undone",
      "Your change was undone.",
    )}`;

  const handleToggleEpisode = (season: number, episode: number) => {
    const key = epKey(season, episode);
    const wasWatched = watchedRef.current.has(key);
    const next = new Set(watchedRef.current);
    if (wasWatched) next.delete(key);
    else next.add(key);
    commitWatched(next);

    const showComplete = buildStats(seasons, next, cacheRef.current).isComplete;

    enqueue(async () => {
      let error: string | undefined;
      try {
        const res = await setEpisodeWatched({
          tmdbId,
          season,
          episode,
          watched: !wasWatched,
          showComplete,
          title,
          posterPath,
        });
        error = res.error;
      } catch {
        error = t("episodes.network_error", "Network error");
      }
      if (error) {
        const rollback = new Set(watchedRef.current);
        if (wasWatched) rollback.add(key);
        else rollback.delete(key);
        commitWatched(rollback);
        toast.error(failMessage(error));
      }
    });
  };

  const handleMarkSeason = async (seasonNumber: number, markWatched: boolean) => {
    const season = seasons.find(s => s.season_number === seasonNumber);
    if (!season) return;

    setBusySeason(seasonNumber);
    if (!cacheRef.current[seasonNumber]) await loadSeason(seasonNumber);
    const numbers = seasonEpisodeNumbers(season, cacheRef.current);
    if (numbers.length === 0) {
      setBusySeason(null);
      toast.error(t("episodes.load_error", "Episode information is unavailable"));
      return;
    }

    const prefix = `${seasonNumber}:`;
    const previous = [...watchedRef.current].filter(k => k.startsWith(prefix));
    const next = new Set(watchedRef.current);
    for (const n of numbers) {
      const key = epKey(seasonNumber, n);
      if (markWatched) next.add(key);
      else next.delete(key);
    }
    commitWatched(next);

    const showComplete = buildStats(seasons, next, cacheRef.current).isComplete;

    enqueue(async () => {
      let error: string | undefined;
      try {
        const res = await setSeasonWatched({
          tmdbId,
          season: seasonNumber,
          episodes: numbers,
          watched: markWatched,
          showComplete,
          title,
          posterPath,
        });
        error = res.error;
      } catch {
        error = t("episodes.network_error", "Network error");
      }
      setBusySeason(null);
      if (error) {
        const rollback = new Set([...watchedRef.current].filter(k => !k.startsWith(prefix)));
        for (const k of previous) rollback.add(k);
        commitWatched(rollback);
        toast.error(failMessage(error));
        return;
      }
      toast.success(
        markWatched
          ? t("episodes.season_marked", "Season marked as watched")
          : t("episodes.season_cleared", "Season marked as unwatched"),
      );
    });
  };

  const handleMarkAll = (markWatched: boolean) => {
    setConfirmClear(false);
    setBusyAll(true);

    const previous = new Set(watchedRef.current);
    const next = new Set<string>();
    if (markWatched) {
      for (const s of seasons) {
        for (const n of seasonEpisodeNumbers(s, cacheRef.current)) {
          next.add(epKey(s.season_number, n));
        }
      }
    }
    commitWatched(next);

    enqueue(async () => {
      let error: string | undefined;
      let serverList: WatchedEpisode[] | undefined;
      try {
        const res = await setShowWatched({ tmdbId, watched: markWatched, title, posterPath });
        error = res.error;
        serverList = res.watchedEpisodes;
      } catch {
        error = t("episodes.network_error", "Network error");
      }
      setBusyAll(false);
      if (error) {
        commitWatched(previous);
        toast.error(failMessage(error));
        return;
      }
      // Server list is authoritative for numbering; only adopt it if nothing else is queued.
      if (serverList && pending.current <= 1) {
        commitWatched(new Set(serverList.map(e => epKey(e.season, e.episode))));
      }
      toast.success(
        markWatched
          ? t("episodes.all_marked", "Everything marked as watched")
          : t("episodes.all_cleared", "All progress cleared"),
      );
    });
  };

  /* ───────────────────────── interactions ───────────────────────── */

  const handleSelectSeason = (seasonNumber: number) => {
    const next = selected === seasonNumber ? null : seasonNumber;
    setSelected(next);
    if (next !== null && !cacheRef.current[next]) void loadSeason(next);
  };

  const toggleGroup = (n: number) =>
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });

  const goToNextUnwatched = () => {
    if (!nextUnwatched) return;
    const { season, episode } = nextUnwatched;
    setOpenGroups(prev => new Set(prev).add(season));
    const id = epDomId(season, episode);
    setHighlight(id);
    window.setTimeout(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.querySelector<HTMLElement>("button[aria-pressed]")?.focus({ preventScroll: true });
    }, 60);
    window.setTimeout(() => setHighlight(null), 2200);
  };

  /* ───────────────────────── render helpers ───────────────────────── */

  const sortEpisodes = (episodes: TvEpisode[]) => {
    const sorted = [...episodes].sort((a, b) => a.episode_number - b.episode_number);
    return episodesDescending ? sorted.reverse() : sorted;
  };

  const renderEpisode = (seasonNumber: number, ep: TvEpisode) => {
    const isWatched = watched.has(epKey(seasonNumber, ep.episode_number));
    const id = epDomId(seasonNumber, ep.episode_number);
    const still = posterUrl(ep.still_path, "w185");
    const shown = displayEpisodeNumber(
      seasonNumber,
      ep.episode_number,
      absoluteOffsets,
      absoluteNumbering,
    );

    const identifier =
      seasonNumber === 0
        ? `${t("episodes.special_single", "Special")} · E${String(ep.episode_number).padStart(2, "0")}`
        : absoluteNumbering
          ? `#${shown}`
          : `S${String(seasonNumber).padStart(2, "0")} · E${String(ep.episode_number).padStart(2, "0")}`;

    const rating =
      typeof ep.vote_average === "number" && ep.vote_average > 0
        ? ep.vote_average.toFixed(1)
        : null;
    const meta = [formatAirDate(ep.air_date), formatRuntime(ep.runtime), rating].filter(
      (part): part is string => Boolean(part),
    );

    const label = isWatched
      ? t("episodes.mark_episode_unwatched", "Mark episode as unwatched")
      : t("episodes.mark_episode_watched", "Mark episode as watched");

    return (
      <li
        key={ep.id}
        id={id}
        className={cn(
          "flex items-center gap-3 rounded-[11px] border border-border/50 bg-card/40 p-2 transition-colors hover:bg-muted/40",
          highlight === id && "border-primary/80 bg-muted/60",
        )}
      >
        <div className='relative h-12 w-20 shrink-0 overflow-hidden rounded-md bg-muted sm:h-14 sm:w-24'>
          <MediaImage src={still} alt='' variant='thumb' />
        </div>

        <div className='min-w-0 flex-1'>
          <p className='text-[11px] font-medium tracking-wide text-muted-foreground tabular-nums uppercase'>
            {identifier}
          </p>
          <p className='truncate text-sm leading-snug font-medium'>
            {ep.name || `Episode ${ep.episode_number}`}
          </p>
          {meta.length > 0 ? (
            <p className='truncate text-xs text-muted-foreground'>{meta.join(" · ")}</p>
          ) : null}
        </div>

        <button
          type='button'
          aria-pressed={isWatched}
          aria-label={label}
          title={label}
          onClick={() => handleToggleEpisode(seasonNumber, ep.episode_number)}
          className='flex size-10 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
        >
          <span
            className={cn(
              "flex size-6 items-center justify-center rounded-full border transition-colors",
              isWatched
                ? "border-emerald-500 bg-emerald-500 text-white"
                : "border-muted-foreground/50 text-transparent hover:border-foreground/60",
            )}
          >
            <Check className='size-3.5' strokeWidth={3} />
          </span>
        </button>
      </li>
    );
  };

  const renderSeasonBody = (seasonNumber: number) => {
    const detail = seasonCache[seasonNumber];
    if (detail) {
      if (detail.episodes.length === 0) {
        return (
          <p className='px-2 py-6 text-sm text-muted-foreground'>
            {t("episodes.none_in_season", "No episodes listed for this season yet.")}
          </p>
        );
      }
      return (
        <ul className='grid grid-cols-[repeat(auto-fill,minmax(min(100%,420px),1fr))] gap-2'>
          {sortEpisodes(detail.episodes).map(ep => renderEpisode(seasonNumber, ep))}
        </ul>
      );
    }
    if (failed.has(seasonNumber)) {
      return (
        <div className='flex items-center gap-3 px-2 py-6 text-sm text-muted-foreground'>
          {t("episodes.season_unavailable", "Episodes for this season couldn't be loaded.")}
          <Button type='button' size='sm' variant='outline' onClick={retryLoad}>
            <RotateCcw className='size-3.5' />
            {t("episodes.retry", "Retry")}
          </Button>
        </div>
      );
    }
    return (
      <div className='flex items-center gap-2 px-2 py-6 text-sm text-muted-foreground'>
        <Loader2 className='size-4 animate-spin' />
        {t("common.loading", "Loading…")}
      </div>
    );
  };

  /* ───────────────────────── view model ───────────────────────── */

  const hasEpisodes = seasons.length > 0 && stats.total > 0;
  const noData = seasons.length === 0 || (failed.size === seasons.length && stats.total === 0);

  const panelTitle =
    selected === null ? t("episodes.all_episodes", "All episodes") : seasonLabel(selected);
  const panelStats =
    selected === null ? { watched: stats.watched, total: stats.total } : statsFor(selected);
  const selectedState =
    selected === null ? null : getSeasonState(panelStats.watched, panelStats.total);

  const groupOrder = useMemo(() => {
    const regular = episodesDescending ? [...regularSeasons].reverse() : regularSeasons;
    return [...regular, ...(specials ? [specials] : [])];
  }, [episodesDescending, regularSeasons, specials]);

  const orderLabel = episodesDescending
    ? t("episodes.order_oldest", "Show oldest episodes first")
    : t("episodes.order_newest", "Show newest episodes first");

  const summary =
    stats.total === 0
      ? t("episodes.unavailable_short", "Episode information is unavailable.")
      : stats.specialsTotal > 0
        ? t("episodes.summary_with_specials", {
            defaultValue: "{total} total episodes, including {specials} specials",
            total: stats.total,
            specials: stats.specialsTotal,
          })
        : t("episodes.summary", {
            defaultValue: "{total} total episodes",
            total: stats.total,
          });

  return (
    <section className='mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6'>
      {/* ── Heading + overall progress ── */}
      <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
        <div className='min-w-0 flex-1 space-y-3'>
          <div>
            <h2 className='text-xl font-semibold tracking-tight'>
              {t("episodes.title", "Episode Guide")}
            </h2>
            <p className='mt-0.5 text-sm text-muted-foreground'>{summary}</p>
          </div>

          {hasEpisodes ? (
            <div className='max-w-[560px] space-y-1.5'>
              <div
                role='progressbar'
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={stats.percent}
                aria-label={t("episodes.progress_aria", "Episodes watched")}
                className='h-2 overflow-hidden rounded-full bg-muted'
              >
                <div
                  className='h-full rounded-full bg-primary transition-[width] duration-300'
                  style={{ width: `${stats.percent}%` }}
                />
              </div>
              <p className='text-sm tabular-nums text-muted-foreground'>
                <span className='font-medium text-foreground'>{stats.percent}% watched</span>
                {stats.regularSeasons > 0
                  ? ` · ${stats.completedSeasons}/${stats.regularSeasons} seasons complete`
                  : null}
              </p>
            </div>
          ) : null}
        </div>

        {/* Show-level action */}
        {hasEpisodes ? (
          <div className='flex shrink-0 flex-wrap items-center gap-2'>
            {stats.isComplete ? (
              confirmClear ? (
                <div className='flex items-center gap-2 text-sm'>
                  <span className='text-muted-foreground'>
                    {t("episodes.confirm_clear", "Clear all watched episodes?")}
                  </span>
                  <Button
                    type='button'
                    size='sm'
                    variant='destructive'
                    className='h-9'
                    onClick={() => handleMarkAll(false)}
                  >
                    {t("episodes.confirm_clear_yes", "Yes, clear")}
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    variant='ghost'
                    className='h-9'
                    onClick={() => setConfirmClear(false)}
                  >
                    {t("common.cancel", "Cancel")}
                  </Button>
                </div>
              ) : (
                <>
                  <span className='inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 text-sm font-medium text-emerald-500'>
                    <Check className='size-4' strokeWidth={2.5} />
                    {t("episodes.completed", "Completed")}
                  </span>
                  <Button
                    type='button'
                    variant='outline'
                    className='h-9'
                    disabled={busyAll}
                    onClick={() => setConfirmClear(true)}
                  >
                    {t("episodes.mark_all_unwatched", "Mark all unwatched")}
                  </Button>
                </>
              )
            ) : (
              <Button
                type='button'
                variant='outline'
                className='h-9'
                disabled={busyAll}
                onClick={() => handleMarkAll(true)}
              >
                {busyAll ? (
                  <Loader2 className='size-4 animate-spin' />
                ) : (
                  <Check className='size-4' />
                )}
                {t("episodes.mark_all_watched", "Mark all watched")}
              </Button>
            )}
          </div>
        ) : null}
      </div>

      {/* ── Season selector (navigation + season ordering only) ── */}
      {orderedSeasons.length > 0 ? (
        <div className='space-y-2'>
          <div className='flex items-center justify-between gap-3'>
            <h3 className='text-sm font-semibold tracking-tight'>
              {t("episodes.seasons_heading", "Seasons")}
            </h3>
            {regularSeasons.length > 1 ? (
              <Button
                type='button'
                size='sm'
                variant={newestSeasonFirst ? "secondary" : "ghost"}
                className='h-9 px-3'
                aria-pressed={newestSeasonFirst}
                onClick={() => setNewestSeasonFirst(!newestSeasonFirst)}
              >
                <ArrowDownNarrowWide className='size-3.5' />
                {t("episodes.newest_first", "Newest first")}
              </Button>
            ) : null}
          </div>

          <SeasonStrip
            items={chips}
            selected={selected}
            busySeason={busySeason}
            disabled={!hasEpisodes}
            onSelect={handleSelectSeason}
            onToggleComplete={handleMarkSeason}
          />
        </div>
      ) : null}

      {/* ── Episode panel: always present, content follows the selection ── */}
      <div className='rounded-xl border border-border/60 bg-card/30'>
        <div className='flex flex-col gap-3 border-b border-border/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between'>
          <div className='flex min-w-0 items-center gap-3'>
            <div className='min-w-0'>
              <h3 className='text-base font-semibold tracking-tight'>{panelTitle}</h3>
              {panelStats.total > 0 ? (
                <p className='text-xs text-muted-foreground tabular-nums'>
                  {panelStats.watched}/{panelStats.total} watched
                </p>
              ) : null}
            </div>
            {selected !== null ? (
              <Button
                type='button'
                size='sm'
                variant='ghost'
                className='h-9 px-3'
                onClick={() => setSelected(null)}
              >
                {t("episodes.back_to_all", "← All episodes")}
              </Button>
            ) : null}
          </div>

          <div className='flex flex-wrap items-center gap-2'>
            {nextUnwatched ? (
              <Button
                type='button'
                size='sm'
                variant='secondary'
                className='h-10 px-3'
                onClick={goToNextUnwatched}
              >
                <ArrowDown className='size-3.5' />
                {t("episodes.next_unwatched", "Next unwatched")}
              </Button>
            ) : null}

            {selected !== null && panelStats.total > 0 ? (
              <Button
                type='button'
                size='sm'
                variant='outline'
                className='h-10 px-3'
                disabled={busySeason === selected}
                onClick={() => handleMarkSeason(selected, selectedState !== "done")}
              >
                {busySeason === selected ? (
                  <Loader2 className='size-3.5 animate-spin' />
                ) : (
                  <Check className='size-3.5' />
                )}
                {selectedState === "done"
                  ? t("episodes.clear_season", "Mark season unwatched")
                  : t("episodes.mark_season", "Mark season watched")}
              </Button>
            ) : null}

            {selected === null && hasEpisodes ? (
              <Button
                type='button'
                size='sm'
                variant='ghost'
                className='h-10 px-3'
                onClick={() =>
                  setOpenGroups(
                    openGroups.size >= orderedSeasons.length
                      ? new Set()
                      : new Set(orderedSeasons.map(s => s.season_number)),
                  )
                }
              >
                {openGroups.size >= orderedSeasons.length
                  ? t("episodes.collapse_all", "Collapse all")
                  : t("episodes.expand_all", "Expand all")}
              </Button>
            ) : null}

            <Button
              type='button'
              size='sm'
              variant={absoluteNumbering ? "secondary" : "outline"}
              className='h-10 px-3'
              aria-pressed={absoluteNumbering}
              onClick={() => setAbsoluteNumbering(!absoluteNumbering)}
            >
              <Hash className='size-3.5' />
              {t("episodes.absolute_numbering", "Absolute numbering")}
            </Button>

            <Button
              type='button'
              variant='outline'
              size='icon'
              className='size-10'
              aria-label={orderLabel}
              title={orderLabel}
              onClick={() => setEpisodesDescending(!episodesDescending)}
            >
              {episodesDescending ? (
                <ArrowDownNarrowWide className='size-4' />
              ) : (
                <ArrowUpNarrowWide className='size-4' />
              )}
            </Button>
          </div>
        </div>

        <div className='p-3 sm:p-4'>
          {noData ? (
            <div className='flex flex-col items-start gap-3 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center'>
              <p>
                {t(
                  "episodes.unavailable",
                  "Episode information isn't available for this show right now.",
                )}
              </p>
              {seasons.length > 0 ? (
                <Button type='button' size='sm' variant='outline' onClick={retryLoad}>
                  <RotateCcw className='size-3.5' />
                  {t("episodes.retry", "Retry")}
                </Button>
              ) : null}
            </div>
          ) : selected !== null ? (
            renderSeasonBody(selected)
          ) : (
            <div className='space-y-3'>
              {groupOrder.map(season => {
                const n = season.season_number;
                const isOpen = openGroups.has(n);
                const s = statsFor(n);
                const state = getSeasonState(s.watched, s.total);
                return (
                  <div key={n}>
                    <button
                      type='button'
                      aria-expanded={isOpen}
                      onClick={() => toggleGroup(n)}
                      className='flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50'
                    >
                      <ChevronDown
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground transition-transform",
                          !isOpen && "-rotate-90",
                        )}
                      />
                      <span className='text-sm font-semibold'>{seasonLabel(n)}</span>
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          state === "done"
                            ? "text-emerald-500"
                            : state === "progress"
                              ? "text-amber-500"
                              : "text-muted-foreground",
                        )}
                      >
                        {s.total > 0 ? `${s.watched}/${s.total} watched` : "—"}
                      </span>
                    </button>
                    {isOpen ? <div className='mt-2'>{renderSeasonBody(n)}</div> : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
