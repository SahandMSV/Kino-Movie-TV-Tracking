"use client";

import { Check, Loader2, RotateCcw } from "lucide-react";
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

type SeasonState = "none" | "progress" | "done";

function getState(watched: number, total: number): SeasonState {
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
  onPrefetch?: (season: number) => void;
};

export function SeasonStrip({
  items,
  selected,
  busySeason,
  disabled,
  onSelect,
  onToggleComplete,
  onPrefetch,
}: SeasonStripProps) {
  const { t } = useTranslate();

  return (
    <div
      role='list'
      aria-label={t("episodes.seasons_label")}
      className='-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 pt-1 scrollbar-none sm:-mx-6 sm:px-6'
    >
      {items.map((item, index) => {
        const state = getState(item.watched, item.total);
        const isSelected = selected === item.number;
        const busy = busySeason === item.number;
        const percent =
          item.total > 0 ? Math.min(100, Math.round((item.watched / item.total) * 100)) : 0;
        const label = item.isSpecial
          ? t("episodes.specials")
          : t("episodes.season_label", { number: item.number });
        const actionLabel =
          state === "done" ? t("episodes.clear_season") : t("episodes.mark_season");
        const startsSpecials = item.isSpecial && index > 0;
        const poster = posterUrl(item.posterPath, "w185");

        return (
          <div key={item.number} role='listitem' className='flex shrink-0 snap-start gap-3'>
            {startsSpecials ? (
              <div aria-hidden className='my-2 w-px shrink-0 self-stretch bg-border/70' />
            ) : null}

            <div
              className='group/season relative w-28 shrink-0'
              onMouseEnter={() => onPrefetch?.(item.number)}
              onFocusCapture={() => onPrefetch?.(item.number)}
            >
              <button
                type='button'
                onClick={() => onSelect(item.number)}
                aria-pressed={isSelected}
                aria-label={label}
                className={cn(
                  "block w-full rounded-xl text-left outline-none transition-colors",
                  "focus-visible:ring-3 focus-visible:ring-ring/50",
                )}
              >
                <div className='relative aspect-[2/3] overflow-hidden rounded-xl bg-muted'>
                  {poster ? (
                    <MediaImage src={poster} alt='' className='h-full w-full object-cover' />
                  ) : null}

                  {state === "done" ? (
                    <div
                      aria-hidden
                      className='absolute left-0 top-0 size-0 border-t-[28px] border-r-[28px] border-t-emerald-500 border-r-transparent'
                    >
                      <Check
                        className='absolute -top-[26px] left-[2px] size-3 text-white'
                        strokeWidth={3}
                      />
                    </div>
                  ) : null}

                  {state === "progress" ? (
                    <div className='absolute inset-x-0 bottom-0 h-1 bg-black/30'>
                      <div
                        className='h-full bg-amber-500 transition-[width]'
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  ) : null}
                </div>

                <div className='mt-2 space-y-0.5 px-0.5'>
                  <p
                    className={cn(
                      "truncate text-sm font-medium transition-colors",
                      isSelected ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {label}
                  </p>
                  <span
                    aria-hidden
                    className={cn(
                      "mt-0.5 block h-0.5 w-6 rounded-full",
                      isSelected ? "bg-primary" : "bg-transparent",
                    )}
                  />
                  <p
                    className={cn(
                      "truncate text-xs tabular-nums",
                      state === "progress" && "font-medium text-amber-600 dark:text-amber-400",
                      state === "done" && "text-emerald-600 dark:text-emerald-400",
                      state === "none" && "text-muted-foreground",
                    )}
                  >
                    {item.total > 0
                      ? state === "none"
                        ? t("episodes.episode_count", { count: item.total })
                        : t("episodes.count_of", { watched: item.watched, total: item.total })
                      : "—"}
                  </p>
                </div>
              </button>

              <button
                type='button'
                disabled={disabled || busy}
                aria-label={actionLabel}
                title={actionLabel}
                onClick={() => onToggleComplete(item.number, state !== "done")}
                className={cn(
                  "absolute right-1.5 top-1.5 flex size-8 items-center justify-center rounded-full border shadow-sm backdrop-blur transition-opacity",
                  "opacity-0 pointer-events-none",
                  "group-hover/season:pointer-events-auto group-hover/season:opacity-100",
                  "group-focus-within/season:pointer-events-auto group-focus-within/season:opacity-100",
                  "focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50",
                  "border-border bg-background/90 text-muted-foreground hover:text-foreground",
                  "[@media(hover:none)]:hidden",
                )}
              >
                {busy ? (
                  <Loader2 className='size-3.5 animate-spin' />
                ) : state === "done" ? (
                  <RotateCcw className='size-3.5' />
                ) : (
                  <Check className='size-3.5' strokeWidth={2.5} />
                )}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
