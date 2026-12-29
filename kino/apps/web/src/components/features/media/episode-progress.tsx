"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowDownUp, Check, ChevronDown, EyeOff, Hash, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslate } from "@tolgee/react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EpisodeDialog } from "@/components/features/media/episode-dialog";
import { EpisodePlaceholders, EpisodeRow } from "@/components/features/media/episode-row";
import { showUndoToast } from "@/components/features/media/episode-toasts";
import { SeasonStrip, type SeasonChipData } from "@/components/features/media/season-strip";
import { useSeasonCache } from "@/hooks/use-season-cache";
import { updateEpisodePreferences, updateShowPreferences } from "@/lib/actions/episode-preferences";
import { setEpisodesWatched } from "@/lib/actions/tracking";
import {
  RANGE_FULL_MAX,
  RANGE_SIZE,
  buildRanges,
  countWatched,
  epKey,
  findNextEpisode,
  isAired,
  isSeasonFull,
  parseKey,
  pickRange,
  regularSeasonsOf,
  type EpisodeRange,
  type EpisodeRef,
} from "@/lib/episodes/logic";
import type { EpisodePreferences, ShowPreferences } from "@/lib/episodes/preferences";
import {
  createProgressStore,
  type ActionHandlers,
  type ProgressAction,
} from "@/lib/episodes/progress-store";
import type { WatchedEpisode } from "@/lib/db/models/watch-entry";
import type { TvSeasonDetail, TvSeasonSummary } from "@/lib/tmdb/details";
import { buildAbsoluteOffsets, displayEpisodeNumber } from "@/lib/tmdb/episode-numbering";
import { cn } from "@/lib/utils";

type EpisodeProgressProps = {
  tmdbId: number;
  title: string;
  posterPath?: string | null;
  seasons: TvSeasonSummary[];
  initialWatched?: WatchedEpisode[];
  hasStatus: boolean;
  initialSeason?: TvSeasonDetail | null;
  initialOpenSeason?: number | null;
  preferences: { account: EpisodePreferences; show: ShowPreferences };
  social?: ReactNode;
};

type ActionKind = { type: "single" } | { type: "major"; label: string } | { type: "undo" };

type GapPrompt = { target: EpisodeRef; earlier: EpisodeRef[] };

const toggleClass = (active: boolean) =>
  cn(
    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
    active
      ? "border-primary/40 bg-primary/10 text-foreground"
      : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground",
  );

export function EpisodeProgress({
  tmdbId,
  title,
  posterPath,
  seasons,
  initialWatched = [],
  hasStatus,
  initialSeason = null,
  initialOpenSeason = null,
  preferences,
  social,
}: EpisodeProgressProps) {
  const { t } = useTranslate();

  const [store] = useState(() =>
    createProgressStore(
      initialWatched.map(e => epKey(e.season, e.episode)),
      async (keys, watched, stamps) => {
        const res = await setEpisodesWatched({
          tmdbId,
          episodes: keys.map(key => ({
            ...parseKey(key),
            watchedAt: watched ? stamps[key] : undefined,
          })),
          watched,
          title,
          posterPath,
        });
        if (res.error || !res.watchedEpisodes) return { ok: false };
        return {
          ok: true,
          watched: res.watchedEpisodes.map(e => epKey(e.season, e.episode)),
          removed: res.removedStamps,
        };
      },
    ),
  );
  const watched = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  useEffect(() => {
    store.sync(initialWatched.map(e => epKey(e.season, e.episode)));
  }, [initialWatched, store]);

  const regularSeasons = regularSeasonsOf(seasons);
  const specials = seasons.find(s => s.season_number === 0) ?? null;
  const offsets = buildAbsoluteOffsets(seasons);
  const { cache, failed, load } = useSeasonCache(
    tmdbId,
    seasons.map(s => s.season_number),
    initialSeason,
  );

  const [openSeason, setOpenSeason] = useState<number | null>(
    initialOpenSeason ?? initialSeason?.season_number ?? null,
  );
  const [busySeason, setBusySeason] = useState<number | null>(null);
  const [detecting, setDetecting] = useState<ReadonlySet<string>>(() => new Set());
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(() => new Set());
  const [rangeBySeason, setRangeBySeason] = useState<Record<number, number>>({});
  const [spoilerOverride, setSpoilerOverride] = useState<boolean | null>(null);
  const [latestFirst, setLatestFirst] = useState(preferences.account.latestFirst);
  const [gapMode, setGapMode] = useState(preferences.account.gapMode);
  const [absolute, setAbsolute] = useState(preferences.show.absoluteNumbering);
  const [includeSpecials, setIncludeSpecials] = useState(preferences.show.includeSpecials);
  const [gapPrompt, setGapPrompt] = useState<GapPrompt | null>(null);
  const [rememberGap, setRememberGap] = useState(false);
  const [clearPrompt, setClearPrompt] = useState<number | null>(null);
  const guideRef = useRef<HTMLDivElement>(null);

  const hideSpoilers = spoilerOverride ?? preferences.account.hideSpoilers;
  const showRatings = preferences.account.showRatings;

  useEffect(() => {
    if (openSeason != null) void load(openSeason);
  }, [load, openSeason]);

  const openDetail = openSeason != null ? cache[openSeason] : undefined;

  if (openSeason != null && openDetail && rangeBySeason[openSeason] === undefined) {
    setRangeBySeason({
      ...rangeBySeason,
      [openSeason]: pickRange(openDetail.episodes, openSeason, watched),
    });
  }

  if (!regularSeasons.length && !specials) return null;

  const numberOf = ({ season, episode }: EpisodeRef) =>
    displayEpisodeNumber(season, episode, offsets, absolute);

  const seasonName = (season: number) =>
    season === 0 ? t("episodes.specials") : t("episodes.season_label", { number: season });

  const statsOf = (season: TvSeasonSummary) => {
    const total = season.episode_count ?? cache[season.season_number]?.episodes.length ?? 0;
    const done = countWatched(watched, season.season_number);
    return { watched: total > 0 ? Math.min(done, total) : done, total };
  };

  const specialsStats = specials ? statsOf(specials) : { watched: 0, total: 0 };
  const overall = regularSeasons.map(statsOf).concat(includeSpecials ? [specialsStats] : []);
  const totalEpisodes = overall.reduce((sum, s) => sum + s.total, 0);
  const watchedCount = overall.reduce((sum, s) => sum + s.watched, 0);
  const percent = totalEpisodes > 0 ? Math.round((watchedCount / totalEpisodes) * 100) : 0;

  const chips: SeasonChipData[] = [
    ...(latestFirst ? [...regularSeasons].reverse() : regularSeasons),
    ...(specials ? [specials] : []),
  ].map(s => ({
    number: s.season_number,
    posterPath: s.poster_path ?? posterPath,
    isSpecial: s.season_number === 0,
    ...statsOf(s),
  }));

  const handlersFor = (kind: ActionKind): ActionHandlers => ({
    onSaved: action => {
      if (kind.type === "major") {
        showUndoToast(`episodes-${action.id}`, kind.label, t("episodes.undo"), () => {
          store.undo(action, handlersFor({ type: "undo" }));
        });
        return;
      }
      if (kind.type === "single") {
        toast.success(singleMessage(action), { id: "episodes-single", duration: 4000 });
        return;
      }
      toast.success(t("episodes.progress_saved"), { duration: 4000 });
    },
    onFailed: action => {
      toast.error(t("episodes.save_failed", { count: action.keys.length }), {
        id: `episodes-failed-${action.id}`,
        duration: 10_000,
        action: {
          label: t("episodes.retry"),
          onClick: () => {
            store.retry(action, handlersFor(kind));
          },
        },
      });
    },
  });

  const singleMessage = (action: ProgressAction) =>
    t(action.watched ? "episodes.single_marked" : "episodes.single_unmarked", {
      number: numberOf(parseKey(action.keys[0])),
    });

  const save = (refs: EpisodeRef[], mark: boolean, kind: ActionKind) => {
    store.apply(
      refs.map(ref => epKey(ref.season, ref.episode)),
      mark,
      handlersFor(kind),
    );
  };

  const markWithEarlier = ({ target, earlier }: GapPrompt) => {
    const batch = [...earlier, target];
    save(batch, true, {
      type: "major",
      label: t("episodes.marked_with_earlier", { count: batch.length }),
    });
  };

  const findEarlierUnwatched = async (target: EpisodeRef): Promise<EpisodeRef[] | null> => {
    const earlier: EpisodeRef[] = [];
    for (const season of regularSeasons) {
      const number = season.season_number;
      if (number > target.season) break;
      if (number < target.season && isSeasonFull(store.getSnapshot(), season)) continue;
      const detail = await load(number);
      if (!detail) return null;
      const current = store.getSnapshot();
      for (const ep of detail.episodes) {
        if (number === target.season && ep.episode_number >= target.episode) continue;
        if (!isAired(ep.air_date) || current.has(epKey(number, ep.episode_number))) continue;
        earlier.push({ season: number, episode: ep.episode_number });
      }
    }
    return earlier;
  };

  const toggleEpisode = async (season: number, episode: number) => {
    if (!hasStatus) {
      toast.error(t("episodes.need_status"));
      return;
    }

    const target = { season, episode };
    const key = epKey(season, episode);
    if (store.getSnapshot().has(key)) {
      save([target], false, { type: "single" });
      return;
    }
    if (season === 0 || gapMode === "only") {
      save([target], true, { type: "single" });
      return;
    }

    setDetecting(prev => new Set(prev).add(key));
    const earlier = await findEarlierUnwatched(target);
    setDetecting(prev => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });

    if (!earlier) {
      toast.error(t("episodes.load_error"));
      return;
    }
    if (!earlier.length) {
      save([target], true, { type: "single" });
      return;
    }
    if (gapMode === "all") {
      markWithEarlier({ target, earlier });
      return;
    }
    setRememberGap(false);
    setGapPrompt({ target, earlier });
  };

  const resolveGapPrompt = (mode: "only" | "all") => {
    if (!gapPrompt) return;
    if (rememberGap) {
      setGapMode(mode);
      void updateEpisodePreferences({ gapMode: mode }).then(res => {
        if (!res.success) toast.error(t("episodes.preference_failed"));
      });
    }
    setGapPrompt(null);
    if (mode === "all") markWithEarlier(gapPrompt);
    else save([gapPrompt.target], true, { type: "single" });
  };

  const persistPreference = async (
    request: Promise<{ success: boolean }>,
    rollback: () => void,
  ) => {
    const res = await request.catch(() => ({ success: false }));
    if (res.success) return;
    rollback();
    toast.error(t("episodes.preference_failed"));
  };

  const changeLatestFirst = (next: boolean) => {
    setLatestFirst(next);
    void persistPreference(updateEpisodePreferences({ latestFirst: next }), () =>
      setLatestFirst(!next),
    );
  };

  const changeAbsolute = (next: boolean) => {
    setAbsolute(next);
    void persistPreference(updateShowPreferences({ tmdbId, absoluteNumbering: next }), () =>
      setAbsolute(!next),
    );
  };

  const changeIncludeSpecials = (next: boolean) => {
    setIncludeSpecials(next);
    void persistPreference(updateShowPreferences({ tmdbId, includeSpecials: next }), () =>
      setIncludeSpecials(!next),
    );
  };

  const resetRange = (season: number) => {
    setRangeBySeason(prev => {
      const next = { ...prev };
      delete next[season];
      return next;
    });
  };

  const selectSeason = (season: number) => {
    if (season !== openSeason) resetRange(season);
    setOpenSeason(season);
    void load(season);
  };

  const toggleSeason = async (season: number, mark: boolean) => {
    if (!hasStatus) {
      toast.error(t("episodes.need_status"));
      return;
    }
    if (!mark) {
      setClearPrompt(season);
      return;
    }

    setBusySeason(season);
    const detail = await load(season);
    setBusySeason(null);
    if (!detail) {
      toast.error(t("episodes.load_error"));
      return;
    }
    save(
      detail.episodes
        .filter(ep => isAired(ep.air_date))
        .map(ep => ({ season, episode: ep.episode_number })),
      true,
      { type: "major", label: t("episodes.season_marked") },
    );
  };

  const clearSeason = (season: number) => {
    setClearPrompt(null);
    save(
      [...store.getSnapshot()].map(parseKey).filter(ref => ref.season === season),
      false,
      { type: "major", label: t("episodes.season_cleared") },
    );
  };

  const openSummary = seasons.find(s => s.season_number === openSeason);
  const openStats = openSummary ? statsOf(openSummary) : null;
  const openComplete = !!openSummary && isSeasonFull(watched, openSummary);
  const nothingToMark =
    !openComplete &&
    !!openDetail &&
    openDetail.episodes.every(
      ep =>
        !isAired(ep.air_date) || watched.has(epKey(openDetail.season_number, ep.episode_number)),
    );
  const nextEpisode = findNextEpisode(seasons, cache, watched);
  const nextInOpenSeason = nextEpisode?.season === openSeason ? nextEpisode : null;

  const expectedCount = openDetail?.episodes.length ?? openSummary?.episode_count ?? 8;
  const ranges = buildRanges(expectedCount);
  const rangeIndex = openSeason != null ? (rangeBySeason[openSeason] ?? 0) : 0;
  const activeRange = ranges[rangeIndex] ?? ranges[0];
  const visibleEpisodes =
    openDetail && activeRange
      ? openDetail.episodes.slice(activeRange.start, activeRange.end + 1)
      : [];

  const rangeLabel = (range: EpisodeRange) => {
    const bound = (index: number) =>
      openSeason == null
        ? index + 1
        : numberOf({
            season: openSeason,
            episode: openDetail?.episodes[index]?.episode_number ?? index + 1,
          });
    return `E${bound(range.start)}–E${bound(range.end)}`;
  };

  const selectRange = (index: number) => {
    if (openSeason == null) return;
    setRangeBySeason(prev => ({ ...prev, [openSeason]: index }));
    requestAnimationFrame(() => guideRef.current?.scrollIntoView({ block: "nearest" }));
  };

  const gapRange = (refs: EpisodeRef[]) => {
    const first = refs[0];
    const last = refs[refs.length - 1];
    const label = (ref: EpisodeRef) =>
      !absolute && first.season !== last.season
        ? `S${ref.season} E${ref.episode}`
        : `E${numberOf(ref)}`;
    return refs.length === 1 ? label(first) : `${label(first)}–${label(last)}`;
  };

  const gapSeasonNames = gapPrompt
    ? [...new Set(gapPrompt.earlier.map(e => e.season))]
        .filter(season => season !== gapPrompt.target.season)
        .map(seasonName)
    : [];

  return (
    <section className='mx-auto max-w-6xl space-y-5 px-4 py-10 sm:px-6'>
      <div className='flex items-start justify-between gap-4'>
        <h2 className='text-xl font-semibold tracking-tight'>{t("episodes.title")}</h2>
        <div className='flex min-h-8 min-w-0 justify-end'>{social}</div>
      </div>

      <p className='-mt-3 text-sm text-muted-foreground'>
        {hasStatus
          ? t("episodes.subtitle", { watched: watchedCount, total: totalEpisodes })
          : t("episodes.need_status")}
      </p>

      <div className='flex flex-wrap items-center gap-3'>
        <p className='text-sm font-medium text-foreground tabular-nums'>{percent}%</p>
        {specials ? (
          <button
            type='button'
            aria-pressed={includeSpecials}
            onClick={() => changeIncludeSpecials(!includeSpecials)}
            className={toggleClass(includeSpecials)}
          >
            {includeSpecials ? <Check className='size-3.5 shrink-0' strokeWidth={2.5} /> : null}
            {t("episodes.include_specials")}
          </button>
        ) : null}
      </div>

      <div className='h-1.5 overflow-hidden rounded-full bg-muted'>
        <div
          className='h-full rounded-full bg-primary transition-[width] duration-300'
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className='flex items-center'>
        <button
          type='button'
          aria-pressed={latestFirst}
          onClick={() => changeLatestFirst(!latestFirst)}
          className={toggleClass(latestFirst)}
        >
          {latestFirst ? (
            <Check className='size-3.5 shrink-0' strokeWidth={2.5} />
          ) : (
            <ArrowDownUp className='size-3.5 shrink-0 opacity-70' />
          )}
          {t("episodes.reverse_order")}
        </button>
      </div>

      <SeasonStrip
        items={chips}
        selected={openSeason}
        busySeason={busySeason}
        disabled={!hasStatus}
        onSelect={selectSeason}
        onToggleComplete={toggleSeason}
        onPrefetch={season => void load(season)}
      />

      {openSeason !== null ? (
        <div
          ref={guideRef}
          className='overflow-hidden rounded-xl border border-border/60 bg-card/40'
        >
          <div className='flex flex-col gap-3 border-b border-border/50 px-4 py-3'>
            <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
              <div className='min-w-0'>
                <p className='text-sm font-semibold tracking-tight'>{seasonName(openSeason)}</p>
                {openStats ? (
                  <p className='mt-0.5 text-xs text-muted-foreground tabular-nums'>
                    {t("episodes.season_progress", {
                      watched: openStats.watched,
                      total: openStats.total,
                    })}
                    {openStats.total > 0
                      ? ` · ${Math.round((openStats.watched / openStats.total) * 100)}%`
                      : null}
                  </p>
                ) : null}
              </div>

              <div className='flex flex-wrap items-center gap-2'>
                {nextInOpenSeason ? (
                  <Button
                    type='button'
                    size='sm'
                    variant='secondary'
                    disabled={!hasStatus}
                    onClick={() => {
                      resetRange(nextInOpenSeason.season);
                      void toggleEpisode(nextInOpenSeason.season, nextInOpenSeason.episode);
                    }}
                  >
                    <Check className='size-3.5' />
                    {t("episodes.mark_episode", { number: numberOf(nextInOpenSeason) })}
                  </Button>
                ) : null}

                <Button
                  type='button'
                  size='sm'
                  variant='outline'
                  disabled={!hasStatus || nothingToMark || busySeason === openSeason}
                  onClick={() => void toggleSeason(openSeason, !openComplete)}
                >
                  {busySeason === openSeason ? (
                    <Loader2 className='size-3.5 animate-spin' />
                  ) : (
                    <Check className='size-3.5' />
                  )}
                  {openComplete ? t("episodes.clear_season") : t("episodes.mark_season")}
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    {t("episodes.view_menu")}
                    <ChevronDown className='size-3.5 opacity-70' />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align='end' className='w-56'>
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>{t("episodes.view_menu")}</DropdownMenuLabel>
                      <DropdownMenuCheckboxItem
                        checked={absolute}
                        onCheckedChange={checked => changeAbsolute(!!checked)}
                      >
                        <Hash className='size-3.5' />
                        {t("episodes.absolute_numbering")}
                      </DropdownMenuCheckboxItem>
                      <DropdownMenuCheckboxItem
                        checked={hideSpoilers}
                        onCheckedChange={checked => {
                          setRevealed(new Set());
                          setSpoilerOverride(!!checked);
                        }}
                      >
                        <EyeOff className='size-3.5' />
                        {t("spoilers.hide_toggle")}
                      </DropdownMenuCheckboxItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {expectedCount > RANGE_FULL_MAX && ranges.length <= 4 ? (
              <div className='flex flex-wrap gap-1'>
                {ranges.map(range => (
                  <button
                    key={range.index}
                    type='button'
                    aria-pressed={rangeIndex === range.index}
                    onClick={() => selectRange(range.index)}
                    className={cn(toggleClass(rangeIndex === range.index), "py-1 tabular-nums")}
                  >
                    {rangeLabel(range)}
                  </button>
                ))}
              </div>
            ) : null}

            {ranges.length > 4 ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "self-start")}
                >
                  {activeRange ? rangeLabel(activeRange) : t("episodes.range")}
                  <ChevronDown className='size-3.5 opacity-70' />
                </DropdownMenuTrigger>
                <DropdownMenuContent align='start' className='max-h-72 overflow-y-auto'>
                  {ranges.map(range => (
                    <DropdownMenuCheckboxItem
                      key={range.index}
                      checked={rangeIndex === range.index}
                      onCheckedChange={() => selectRange(range.index)}
                    >
                      {rangeLabel(range)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>

          <div className='px-2 py-1 sm:px-3'>
            {openDetail ? (
              <ul className='divide-y divide-border/40'>
                {visibleEpisodes.map(ep => {
                  const ref = { season: openSeason, episode: ep.episode_number };
                  const key = epKey(ref.season, ref.episode);
                  return (
                    <EpisodeRow
                      key={ep.id}
                      episode={ep}
                      number={numberOf(ref)}
                      watched={watched.has(key) || detecting.has(key)}
                      hidden={hideSpoilers && !watched.has(key) && !revealed.has(key)}
                      showRating={showRatings}
                      disabled={!hasStatus || detecting.has(key)}
                      onToggle={() => void toggleEpisode(ref.season, ref.episode)}
                      onReveal={() => setRevealed(prev => new Set(prev).add(key))}
                    />
                  );
                })}
              </ul>
            ) : failed.has(openSeason) ? (
              <div className='flex h-[72px] items-center justify-center gap-3 text-sm text-muted-foreground'>
                {t("episodes.load_error")}
                <Button type='button' size='sm' variant='outline' onClick={() => load(openSeason)}>
                  {t("episodes.retry")}
                </Button>
              </div>
            ) : (
              <EpisodePlaceholders
                count={expectedCount > RANGE_FULL_MAX ? RANGE_SIZE : expectedCount}
              />
            )}
          </div>
        </div>
      ) : null}

      {gapPrompt ? (
        <EpisodeDialog
          title={t("episodes.gap_title")}
          onClose={() => setGapPrompt(null)}
          description={
            <>
              <p>
                {t("episodes.gap_body", {
                  count: gapPrompt.earlier.length,
                  range: gapRange(gapPrompt.earlier),
                })}
              </p>
              {gapSeasonNames.length ? (
                <p className='text-xs'>{gapSeasonNames.join(", ")}</p>
              ) : null}
            </>
          }
        >
          <label className='mt-4 flex items-center gap-2 text-xs text-muted-foreground'>
            <input
              type='checkbox'
              checked={rememberGap}
              onChange={e => setRememberGap(e.target.checked)}
              className='size-3.5 rounded border'
            />
            {t("episodes.gap_remember")}
          </label>
          <div className='mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end'>
            <Button type='button' variant='ghost' size='sm' onClick={() => setGapPrompt(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => resolveGapPrompt("only")}
            >
              {t("episodes.gap_only")}
            </Button>
            <Button type='button' size='sm' onClick={() => resolveGapPrompt("all")}>
              {t("episodes.gap_all")}
            </Button>
          </div>
        </EpisodeDialog>
      ) : null}

      {clearPrompt != null ? (
        <EpisodeDialog
          title={t("episodes.clear_confirm_title")}
          description={<p>{t("episodes.clear_confirm_body")}</p>}
          onClose={() => setClearPrompt(null)}
        >
          <div className='mt-4 flex justify-end gap-2'>
            <Button type='button' variant='outline' size='sm' onClick={() => setClearPrompt(null)}>
              {t("common.cancel")}
            </Button>
            <Button type='button' size='sm' onClick={() => clearSeason(clearPrompt)}>
              {t("episodes.clear_season")}
            </Button>
          </div>
        </EpisodeDialog>
      ) : null}
    </section>
  );
}
