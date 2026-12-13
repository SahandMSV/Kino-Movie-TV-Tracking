"use client";

import { Check, Loader2, Minus } from "lucide-react";
import { useTranslate } from "@tolgee/react";
import { MediaImage } from "@/components/common/media-image";
import { posterUrl } from "@/lib/tmdb/config";
import { cn } from "@/lib/utils";

export type SeasonChipData = {
  number: number;
  posterPath?: string | null;
  watched: number;
  total: number;
  isSpecial: boolean;
};

export type SeasonState = "none" | "progress" | "done";

export function getSeasonState(watched: number, total: number): SeasonState {
  if (watched <= 0) return "none";
  if (total > 0 && watched >= total) return "done";
  return "progress";
}

type SeasonStripProps = {
  items: SeasonChipData[];
  selected: number | null;
  busySeason: number | null;
  disabled?: boolean;
  onSelect: (season: number) => void;
  onToggleComplete: (season: number, nextWatched: boolean) => void;
};

export function SeasonStrip({
  items,
  selected,
  busySeason,
  disabled,
  onSelect,
  onToggleComplete,
}: SeasonStripProps) {
  const { t } = useTranslate();

  return (
    <div
      role='list'
      aria-label={t("episodes.seasons_label", "Seasons")}
      className='-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 pt-1 scrollbar-none sm:-mx-6 sm:px-6'
    >
      {items.map((item, index) => {
        const state = getSeasonState(item.watched, item.total);
        const isSelected = selected === item.number;
        const busy = busySeason === item.number;
        const startsSpecials = item.isSpecial && index > 0;

        const name = item.isSpecial
          ? t("episodes.specials", "Specials")
          : `S${String(item.number).padStart(2, "0")}`;
        const fullName = item.isSpecial
          ? t("episodes.specials", "Specials")
          : t("episodes.season_label", { number: item.number });
        const progressText = item.total > 0 ? `${item.watched}/${item.total} watched` : "—";

        const checkboxLabel =
          state === "done"
            ? t("episodes.mark_season_unwatched_aria", {
                defaultValue: "Mark {name} as unwatched",
                name: fullName,
              })
            : t("episodes.mark_season_watched_aria", {
                defaultValue: "Mark {name} as watched",
                name: fullName,
              });

        return (
          <div key={item.number} role='listitem' className='flex shrink-0 snap-start gap-3'>
            {startsSpecials ? (
              <div aria-hidden className='my-2 w-px shrink-0 self-stretch bg-border/60' />
            ) : null}

            <div
              className={cn(
                "w-32 shrink-0 overflow-hidden rounded-[11px] border p-1.5 transition-colors",
                isSelected
                  ? "border-primary/80 bg-muted/60"
                  : "border-transparent hover:bg-muted/30",
              )}
            >
              {/* Cover: selects the season. Nothing is drawn over the artwork. */}
              <button
                type='button'
                onClick={() => onSelect(item.number)}
                aria-pressed={isSelected}
                aria-label={`${fullName}, ${progressText}`}
                className='group block w-full rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
              >
                <div className='relative aspect-2/3 overflow-hidden rounded-lg bg-muted'>
                  <MediaImage
                    src={posterUrl(item.posterPath, "w185")}
                    alt=''
                    variant='poster'
                    imgClassName='transition-transform duration-300 group-hover:scale-105'
                  />
                </div>
              </button>

              {/* Footer: watched-state control + identity/progress */}
              <div className='mt-1 flex items-center gap-1'>
                <button
                  type='button'
                  role='checkbox'
                  aria-checked={state === "done" ? true : state === "progress" ? "mixed" : false}
                  aria-label={checkboxLabel}
                  title={checkboxLabel}
                  disabled={disabled || busy}
                  onClick={() => onToggleComplete(item.number, state !== "done")}
                  className='-ml-1.5 flex size-10 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50'
                >
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-md border transition-colors",
                      state === "none" && "border-muted-foreground/50 bg-transparent",
                      state === "progress" && "border-amber-500 bg-amber-500/20 text-amber-500",
                      state === "done" && "border-emerald-500 bg-emerald-500 text-white",
                    )}
                  >
                    {busy ? (
                      <Loader2 className='size-3 animate-spin' />
                    ) : state === "done" ? (
                      <Check className='size-3.5' strokeWidth={3} />
                    ) : state === "progress" ? (
                      <Minus className='size-3.5' strokeWidth={3} />
                    ) : null}
                  </span>
                </button>

                <button
                  type='button'
                  tabIndex={-1}
                  aria-hidden
                  onClick={() => onSelect(item.number)}
                  className='min-w-0 flex-1 cursor-pointer text-left'
                >
                  <span className='block truncate text-sm leading-tight font-semibold'>{name}</span>
                  <span
                    className={cn(
                      "block truncate text-[11px] leading-tight tabular-nums",
                      state === "done"
                        ? "text-emerald-500"
                        : state === "progress"
                          ? "text-amber-500"
                          : "text-muted-foreground",
                    )}
                  >
                    {progressText}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
