"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowDownUp, Check, Eye, EyeOff, Hash, Loader2, Play, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useTranslate } from "@tolgee/react";
import { Button } from "@/components/ui/button";
import { MediaImage } from "@/components/common/media-image";
import { SeasonStrip, type SeasonChipData } from "@/components/features/media/season-strip";
import { usePersistedBoolean } from "@/hooks/use-persisted-boolean";
import { posterUrl } from "@/lib/tmdb/config";
import { buildAbsoluteOffsets, displayEpisodeNumber } from "@/lib/tmdb/episode-numbering";
import { formatRuntime } from "@/lib/tmdb/format";
import { getTvSeasonAction } from "@/lib/actions/tv-season";
import { setSeasonWatched, toggleEpisodeWatched } from "@/lib/actions/tracking";
import type { TvSeasonSummary, TvSeasonDetail, TvEpisode } from "@/lib/tmdb/details";
import type { WatchedEpisode } from "@/lib/db/models/watch-entry";
import { cn } from "@/lib/utils";

type EpisodeProgressProps = {
  tmdbId: number;
  title: string;
  posterPath?: string | null;
  seasons: TvSeasonSummary[];
  initialWatched?: WatchedEpisode[];
  hasStatus: boolean;
  completed: boolean;
};

function epKey(season: number, episode: number) {
  return `${season}:${episode}`;
}

function formatAirDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  // Keep it compact: "Sep 24, 2009"
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export function EpisodeProgress({
  tmdbId,
  title,
  posterPath,
  seasons,
  initialWatched = [],
  hasStatus,
  completed,
}: EpisodeProgressProps) {
  const { t } = useTranslate();
  const [watched, setWatched] = useState<Set<string>>(
    () => new Set(initialWatched.map(e => epKey(e.season, e.episode))),
  );
  const [openSeason, setOpenSeason] = useState<number | null>(null);
  const [seasonCache, setSeasonCache] = useState<Record<number, TvSeasonDetail>>({});
  const [loadingSeason, setLoadingSeason] = useState<number | null>(null);
  const [busySeason, setBusySeason] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const [hideSpoilers, setHideSpoilers] = usePersistedBoolean("kino:episodes:hide-spoilers", true);

  // View preferences (persisted per browser)
  const [latestFirst, setLatestFirst] = usePersistedBoolean("kino:episodes:latest-first", false);
  const [absoluteNumbering, setAbsoluteNumbering] = usePersistedBoolean(
    "kino:episodes:absolute",
    false,
  );
  const [includeSpecials, setIncludeSpecials] = usePersistedBoolean(
    "kino:episodes:include-specials",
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

  const absoluteOffsets = useMemo(() => buildAbsoluteOffsets(seasons), [seasons]);

  const furthest = Math.max(
    0,
    ...[...watched].map(key => {
      const [season, episode] = key.split(":").map(Number);
      return season > 0 ? season * 100_000 + episode : 0;
    }),
  );

  const isSpoiler = (season: number, episode: number) => {
    const key = epKey(season, episode);
    if (!hideSpoilers || completed || watched.has(key) || revealed.has(key)) return false;
    return season === 0 || season * 100_000 + episode > furthest;
  };

  const countWatchedIn = (seasonNumber: number) => {
    let count = 0;
    for (const key of watched) {
      if (key.startsWith(`${seasonNumber}:`)) count += 1;
    }
    return count;
  };

  const seasonStats = (season: TvSeasonSummary) => {
    const detail = seasonCache[season.season_number];
    const total = season.episode_count ?? detail?.episodes.length ?? 0;
    let done = 0;
    if (detail) {
      for (const ep of detail.episodes) {
        if (watched.has(epKey(season.season_number, ep.episode_number))) done += 1;
      }
    } else {
      done = countWatchedIn(season.season_number);
    }
    return { watched: total > 0 ? Math.min(done, total) : done, total };
  };

  const regularTotal = regularSeasons.reduce((sum, s) => sum + (s.episode_count ?? 0), 0);
  const regularWatched = regularSeasons.reduce((sum, s) => sum + seasonStats(s).watched, 0);
  const specialsStats = specials ? seasonStats(specials) : { watched: 0, total: 0 };

  const totalEpisodes = regularTotal + (includeSpecials ? specialsStats.total : 0);
  const watchedCount = regularWatched + (includeSpecials ? specialsStats.watched : 0);
  const percent =
    totalEpisodes > 0 ? Math.min(100, Math.round((watchedCount / totalEpisodes) * 100)) : 0;

  const chips: SeasonChipData[] = [
    ...(latestFirst ? [...regularSeasons].reverse() : regularSeasons).map(s => ({
      number: s.season_number,
      posterPath: s.poster_path ?? posterPath,
      isSpecial: false,
      ...seasonStats(s),
    })),
    ...(specials
      ? [
          {
            number: 0,
            posterPath: specials.poster_path ?? posterPath,
            isSpecial: true,
            ...specialsStats,
          },
        ]
      : []),
  ];

  if (!regularSeasons.length && !specials) return null;

  const loadSeason = async (seasonNumber: number) => {
    if (seasonCache[seasonNumber]) return seasonCache[seasonNumber];
    setLoadingSeason(seasonNumber);
    const res = await getTvSeasonAction(tmdbId, seasonNumber);
    setLoadingSeason(null);
    if (!res.success || !res.data) {
      toast.error(res.error ?? t("episodes.load_error"));
      return null;
    }
    setSeasonCache(prev => ({ ...prev, [seasonNumber]: res.data! }));
    return res.data;
  };

  const handleSelectSeason = async (seasonNumber: number) => {
    if (openSeason === seasonNumber) {
      setOpenSeason(null);
      return;
    }
    setOpenSeason(seasonNumber);
    await loadSeason(seasonNumber);
  };

  const handleToggleEpisode = (season: number, episode: number) => {
    if (!hasStatus) {
      toast.error(t("episodes.need_status"));
      return;
    }

    const key = epKey(season, episode);
    const wasWatched = watched.has(key);
    const next = new Set(watched);
    if (wasWatched) next.delete(key);
    else next.add(key);
    setWatched(next);

    startTransition(async () => {
      const res = await toggleEpisodeWatched({
        tmdbId,
        season,
        episode,
        title,
        posterPath,
      });
      if (res.error) {
        setWatched(watched);
        toast.error(res.error);
        return;
      }
      if (res.watchedEpisodes) {
        setWatched(new Set(res.watchedEpisodes.map(e => epKey(e.season, e.episode))));
      }
    });
  };

  const handleMarkSeason = async (seasonNumber: number, markWatched: boolean) => {
    if (!hasStatus) {
      toast.error(t("episodes.need_status"));
      return;
    }

    setBusySeason(seasonNumber);
    const detail = seasonCache[seasonNumber] ?? (await loadSeason(seasonNumber));
    if (!detail) {
      setBusySeason(null);
      return;
    }

    const episodeNumbers = detail.episodes.map(e => e.episode_number);
    const next = new Set(watched);
    for (const ep of episodeNumbers) {
      const key = epKey(seasonNumber, ep);
      if (markWatched) next.add(key);
      else next.delete(key);
    }
    setWatched(next);

    startTransition(async () => {
      const res = await setSeasonWatched({
        tmdbId,
        season: seasonNumber,
        episodes: episodeNumbers,
        watched: markWatched,
        title,
        posterPath,
      });
      setBusySeason(null);
      if (res.error) {
        setWatched(watched);
        toast.error(res.error);
        return;
      }
      if (res.watchedEpisodes) {
        setWatched(new Set(res.watchedEpisodes.map(e => epKey(e.season, e.episode))));
      }
      toast.success(markWatched ? t("episodes.season_marked") : t("episodes.season_cleared"));
    });
  };

  /** First unwatched episode in the currently open season (or null). */
  const nextUnwatched = useMemo(() => {
    if (openSeason == null) return null;
    const detail = seasonCache[openSeason];
    if (!detail) return null;
    for (const ep of detail.episodes) {
      if (!watched.has(epKey(openSeason, ep.episode_number))) {
        return ep;
      }
    }
    return null;
  }, [openSeason, seasonCache, watched]);

  const openStats =
    openSeason == null
      ? null
      : (() => {
          const season = seasons.find(s => s.season_number === openSeason);
          return season ? seasonStats(season) : null;
        })();

  const openLabel =
    openSeason === null
      ? null
      : openSeason === 0
        ? t("episodes.specials")
        : t("episodes.season_label", { number: openSeason });

  const renderEpisodeRow = (seasonNumber: number, ep: TvEpisode) => {
    const isWatched = watched.has(epKey(seasonNumber, ep.episode_number));
    const spoiler = isSpoiler(seasonNumber, ep.episode_number);
    const still = posterUrl(ep.still_path, "w185");
    const shownNumber = displayEpisodeNumber(
      seasonNumber,
      ep.episode_number,
      absoluteOffsets,
      absoluteNumbering,
    );
    const air = formatAirDate(ep.air_date);
    const runtime = formatRuntime(ep.runtime);
    const rating =
      typeof ep.vote_average === "number" && ep.vote_average > 0
        ? ep.vote_average.toFixed(1)
        : null;

    const metaParts = [air, runtime, rating ? `${rating}` : null].filter(Boolean);

    return (
      <li key={ep.id}>
        <div
          className={cn(
            "group flex w-full items-center gap-3 rounded-lg px-2 py-2.5 transition-colors",
            "hover:bg-muted/40",
            isWatched && "opacity-80",
          )}
        >
          {/* Dedicated tracking control — larger hit area */}
          <button
            type='button'
            disabled={isPending || !hasStatus}
            onClick={() => handleToggleEpisode(seasonNumber, ep.episode_number)}
            aria-label={isWatched ? "Mark as unwatched" : "Mark as watched"}
            aria-pressed={isWatched}
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isWatched
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
              !hasStatus && "cursor-not-allowed opacity-50",
            )}
          >
            {isWatched ? <Check className='size-3.5' strokeWidth={2.5} /> : null}
          </button>

          {/* Still */}
          <div className='relative hidden h-14 w-[100px] shrink-0 overflow-hidden rounded-md bg-muted sm:block'>
            <MediaImage
              src={still}
              alt=''
              variant='thumb'
              imgClassName={spoiler ? "scale-110 blur-lg" : undefined}
            />
          </div>

          {/* Content */}
          <div className='min-w-0 flex-1'>
            <div className='flex items-start justify-between gap-3'>
              <div className='min-w-0'>
                <p className='text-[11px] font-medium tracking-wide text-muted-foreground tabular-nums uppercase'>
                  {seasonNumber === 0
                    ? `Special · E${shownNumber}`
                    : absoluteNumbering
                      ? `E${shownNumber}`
                      : `S${String(seasonNumber).padStart(2, "0")} · E${String(ep.episode_number).padStart(2, "0")}`}
                </p>
                {spoiler ? (
                  <button
                    type='button'
                    onClick={() =>
                      setRevealed(prev => new Set(prev).add(epKey(seasonNumber, ep.episode_number)))
                    }
                    className='mt-0.5 flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground'
                  >
                    <Eye className='size-3.5' />
                    {t("spoilers.reveal_title")}
                  </button>
                ) : (
                  <p className='mt-0.5 truncate text-sm font-medium leading-snug'>
                    {ep.name || `Episode ${ep.episode_number}`}
                  </p>
                )}
                {metaParts.length > 0 ? (
                  <p className='mt-0.5 truncate text-xs text-muted-foreground'>
                    {metaParts.join(" · ")}
                  </p>
                ) : null}
              </div>

              {isWatched ? (
                <span className='mt-0.5 shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium tracking-wide text-primary uppercase'>
                  Watched
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </li>
    );
  };

  const renderEpisodes = (seasonNumber: number) => {
    const detail = seasonCache[seasonNumber];
    const loading = loadingSeason === seasonNumber;

    if (loading && !detail) {
      return (
        <div className='flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground'>
          <Loader2 className='size-4 animate-spin' />
          {t("common.loading")}
        </div>
      );
    }
    if (!detail) return null;

    return (
      <ul className='divide-y divide-border/40'>
        {detail.episodes.map(ep => renderEpisodeRow(seasonNumber, ep))}
      </ul>
    );
  };

  return (
    <section className='mx-auto max-w-6xl space-y-5 px-4 py-10 sm:px-6'>
      {/* Section header */}
      <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
        <div>
          <h2 className='text-xl font-semibold tracking-tight'>{t("episodes.title")}</h2>
          <p className='mt-0.5 text-sm text-muted-foreground'>
            {hasStatus
              ? t("episodes.subtitle", { watched: watchedCount, total: totalEpisodes })
              : t("episodes.need_status")}
          </p>
        </div>
        {totalEpisodes > 0 && (
          <p className='text-sm font-medium tabular-nums text-muted-foreground'>{percent}%</p>
        )}
      </div>

      {totalEpisodes > 0 && (
        <div className='h-1.5 overflow-hidden rounded-full bg-muted'>
          <div
            className='h-full rounded-full bg-primary transition-[width] duration-300'
            style={{ width: `${percent}%` }}
          />
        </div>
      )}

      {/* Preference controls — grouped by responsibility */}
      <div className='flex flex-wrap items-center gap-2'>
        <span className='mr-1 hidden text-xs font-medium text-muted-foreground sm:inline'>
          Display
        </span>
        <Button
          type='button'
          size='sm'
          variant={latestFirst ? "secondary" : "outline"}
          aria-pressed={latestFirst}
          onClick={() => setLatestFirst(!latestFirst)}
        >
          <ArrowDownUp className='size-3.5' />
          {t("episodes.reverse_order")}
        </Button>
        <Button
          type='button'
          size='sm'
          variant={absoluteNumbering ? "secondary" : "outline"}
          aria-pressed={absoluteNumbering}
          onClick={() => setAbsoluteNumbering(!absoluteNumbering)}
        >
          <Hash className='size-3.5' />
          {t("episodes.absolute_numbering")}
        </Button>
        <Button
          type='button'
          size='sm'
          variant={hideSpoilers ? "secondary" : "outline"}
          aria-pressed={hideSpoilers}
          onClick={() => {
            setRevealed(new Set());
            setHideSpoilers(!hideSpoilers);
          }}
        >
          <EyeOff className='size-3.5' />
          {t("spoilers.hide_toggle")}
        </Button>
        {specials ? (
          <Button
            type='button'
            size='sm'
            variant={includeSpecials ? "secondary" : "outline"}
            aria-pressed={includeSpecials}
            onClick={() => setIncludeSpecials(!includeSpecials)}
          >
            <Sparkles className='size-3.5' />
            {t("episodes.include_specials")}
          </Button>
        ) : null}
      </div>

      <SeasonStrip
        items={chips}
        selected={openSeason}
        busySeason={busySeason}
        onSelect={handleSelectSeason}
        onToggleComplete={handleMarkSeason}
      />

      {/* Open season panel */}
      {openSeason !== null ? (
        <div className='overflow-hidden rounded-xl border border-border/60 bg-card/40'>
          {/* Season context bar */}
          <div className='flex flex-col gap-3 border-b border-border/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between'>
            <div className='min-w-0'>
              <p className='text-sm font-semibold tracking-tight'>{openLabel}</p>
              {openStats ? (
                <p className='mt-0.5 text-xs text-muted-foreground tabular-nums'>
                  {openStats.watched} of {openStats.total || "—"} watched
                  {openStats.total > 0
                    ? ` · ${Math.min(100, Math.round((openStats.watched / openStats.total) * 100))}%`
                    : null}
                </p>
              ) : null}
            </div>

            <div className='flex flex-wrap items-center gap-2'>
              {nextUnwatched ? (
                <Button
                  type='button'
                  size='sm'
                  variant='secondary'
                  disabled={!hasStatus || isPending}
                  onClick={() => handleToggleEpisode(openSeason, nextUnwatched.episode_number)}
                >
                  <Play className='size-3.5' />
                  Next · E
                  {displayEpisodeNumber(
                    openSeason,
                    nextUnwatched.episode_number,
                    absoluteOffsets,
                    absoluteNumbering,
                  )}
                </Button>
              ) : null}

              <Button
                type='button'
                size='sm'
                variant='outline'
                disabled={!hasStatus || busySeason === openSeason}
                onClick={() =>
                  handleMarkSeason(
                    openSeason,
                    !(openStats && openStats.total > 0 && openStats.watched >= openStats.total),
                  )
                }
              >
                {busySeason === openSeason ? (
                  <Loader2 className='size-3.5 animate-spin' />
                ) : (
                  <Check className='size-3.5' />
                )}
                {openStats && openStats.total > 0 && openStats.watched >= openStats.total
                  ? t("episodes.clear_season")
                  : t("episodes.mark_season")}
              </Button>
            </div>
          </div>

          <div className='px-2 py-1 sm:px-3'>{renderEpisodes(openSeason)}</div>
        </div>
      ) : null}
    </section>
  );
}
