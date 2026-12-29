"use client";

import { Check, Eye, EyeOff, Sparkles } from "lucide-react";
import { useTranslate } from "@tolgee/react";
import { MediaImage } from "@/components/common/media-image";
import { formatAirDate, ratingColor } from "@/lib/episodes/logic";
import { posterUrl } from "@/lib/tmdb/config";
import type { TvEpisode } from "@/lib/tmdb/details";
import { cn } from "@/lib/utils";

type Props = {
  episode: TvEpisode;
  number: number;
  watched: boolean;
  hidden: boolean;
  showRating: boolean;
  disabled: boolean;
  onToggle: () => void;
  onReveal: () => void;
};

export function EpisodeRow({
  episode,
  number,
  watched,
  hidden,
  showRating,
  disabled,
  onToggle,
  onReveal,
}: Props) {
  const { t } = useTranslate();
  const still = posterUrl(episode.still_path, "w185");
  const rating = episode.vote_average && episode.vote_average > 0 ? episode.vote_average : null;

  return (
    <li className='flex h-[72px] items-center gap-3 px-2'>
      <button
        type='button'
        disabled={disabled}
        onClick={onToggle}
        aria-label={t(watched ? "episodes.unmark_label" : "episodes.mark_label", { number })}
        aria-pressed={watched}
        className='flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50'
      >
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-full border-2 transition-colors",
            watched
              ? "border-primary bg-primary text-primary-foreground"
              : "border-muted-foreground/50",
          )}
        >
          {watched ? <Check className='size-3.5' strokeWidth={3} /> : null}
        </span>
      </button>

      <div className='relative h-14 w-[100px] shrink-0 overflow-hidden rounded-md bg-muted'>
        {hidden ? (
          <div className='flex h-full w-full items-center justify-center'>
            <EyeOff className='size-4 text-muted-foreground/50' />
          </div>
        ) : still ? (
          <MediaImage src={still} alt='' variant='thumb' />
        ) : (
          <div className='flex h-full w-full items-center justify-center'>
            <Sparkles className='size-4 text-muted-foreground/40' />
          </div>
        )}
      </div>

      <div className='min-w-0 flex-1'>
        <p className='truncate text-xs text-muted-foreground tabular-nums'>
          {t("episodes.episode_num", { number })}
          {episode.runtime
            ? ` · ${t("episodes.runtime_minutes", { minutes: episode.runtime })}`
            : null}
        </p>
        <p
          className={cn(
            "mt-0.5 truncate text-sm leading-snug font-medium",
            hidden && "text-muted-foreground",
          )}
        >
          {hidden
            ? t("episodes.title_hidden")
            : episode.name || t("episodes.episode_fallback", { number })}
        </p>
        <p className='mt-0.5 truncate text-xs text-muted-foreground'>
          {formatAirDate(episode.air_date) ?? "\u00a0"}
        </p>
      </div>

      <div className='flex size-11 shrink-0 items-center justify-end'>
        {hidden ? (
          <button
            type='button'
            onClick={onReveal}
            aria-label={t("episodes.reveal_label", { number })}
            title={t("spoilers.reveal_title")}
            className='flex size-11 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50'
          >
            <Eye className='size-4' />
          </button>
        ) : showRating && rating != null ? (
          <span className={cn("text-xs font-medium tabular-nums", ratingColor(rating))}>
            {rating.toFixed(1)}
          </span>
        ) : null}
      </div>
    </li>
  );
}

export function EpisodePlaceholders({ count }: { count: number }) {
  return (
    <ul className='animate-pulse divide-y divide-border/40' aria-busy>
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className='flex h-[72px] items-center gap-3 px-2'>
          <div className='flex size-11 shrink-0 items-center justify-center'>
            <div className='size-6 rounded-full bg-muted' />
          </div>
          <div className='h-14 w-[100px] shrink-0 rounded-md bg-muted' />
          <div className='min-w-0 flex-1 space-y-1.5'>
            <div className='h-3 w-16 rounded bg-muted' />
            <div className='h-3.5 w-2/3 rounded bg-muted' />
            <div className='h-3 w-20 rounded bg-muted' />
          </div>
          <div className='size-11 shrink-0' />
        </li>
      ))}
    </ul>
  );
}
