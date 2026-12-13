"use client";

import { Check, Loader2 } from "lucide-react";
import { useTranslate } from "@tolgee/react";
import { Button } from "@/components/ui/button";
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

        return (
          <div key={item.number} role='listitem' className='flex shrink-0 snap-start gap-3'>
            {startsSpecials ? (
              <div aria-hidden className='my-2 w-px shrink-0 self-stretch bg-border/70' />
            ) : null}

            <div className='relative w-28 shrink-0'>
              <button
                type='button'
                onClick={() => onSelect(item.number)}
                aria-pressed={isSelected}
                aria-label={label}
                className={cn(
                  "group block w-full rounded-xl text-left outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring/50",
                  isSelected && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                )}
              >
                <div
                  className={cn(
                    "relative aspect-2/3 overflow-hidden rounded-xl border bg-muted transition-colors",
                    item.isSpecial && "border-dashed",
                    state === "none" && "border-border/60",
                    state === "progress" && "border-amber-500/70",
                    state === "done" && "border-emerald-500/70",
                    isSelected && "border-primary/80",
                  )}
                >
                  <MediaImage
                    src={posterUrl(item.posterPath, "w185")}
                    alt=''
                    variant='poster'
                    imgClassName={cn(
                      "transition-transform duration-300 group-hover:scale-105",
                      state === "done" && "opacity-80",
                    )}
                  />

                  {item.isSpecial ? (
                    <span className='absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-white uppercase backdrop-blur-sm'>
                      Specials
                    </span>
                  ) : null}

                  {state === "progress" ? (
                    <div
                      className='absolute inset-x-0 bottom-0 h-1.5 bg-black/40'
                      role='progressbar'
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      aria-label={t("episodes.in_progress")}
                    >
                      <div
                        className='h-full bg-amber-500 transition-[width] duration-300'
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  ) : null}

                  {state === "done" ? (
                    <div className='absolute inset-0 flex items-center justify-center bg-black/25'>
                      <div className='flex size-8 items-center justify-center rounded-full bg-emerald-500 text-white shadow'>
                        <Check className='size-4' strokeWidth={2.5} />
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className='mt-2 space-y-0.5 px-0.5'>
                  <p className='truncate text-sm font-medium'>{label}</p>
                  <p
                    className={cn(
                      "truncate text-xs tabular-nums",
                      state === "progress"
                        ? "font-medium text-amber-600 dark:text-amber-400"
                        : state === "done"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground",
                    )}
                  >
                    {item.total > 0
                      ? state === "progress"
                        ? `${item.watched} of ${item.total}`
                        : state === "done"
                          ? `${item.total} watched`
                          : `${item.total} episodes`
                      : "—"}
                  </p>
                </div>
              </button>

              <Button
                type='button'
                variant='outline'
                size='icon-xs'
                disabled={disabled || busy}
                aria-label={actionLabel}
                title={actionLabel}
                onClick={() => onToggleComplete(item.number, state !== "done")}
                className={cn(
                  "absolute right-1.5 top-1.5 shadow-sm backdrop-blur",
                  state === "none" &&
                    "border-border bg-background/80 text-muted-foreground hover:bg-background hover:text-foreground dark:bg-background/70",
                  state === "progress" &&
                    "border-amber-500/70 bg-amber-500/20 text-amber-600 hover:bg-amber-500/30 dark:text-amber-400",
                  state === "done" &&
                    "border-emerald-500 bg-emerald-500 text-white hover:border-emerald-500/80 hover:bg-emerald-500/80 dark:bg-emerald-500 dark:hover:bg-emerald-500/80",
                )}
              >
                {busy ? <Loader2 className='animate-spin' /> : <Check />}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
