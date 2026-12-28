"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import { Star } from "lucide-react";
import { MediaImage } from "@/components/common/media-image";
import { SpoilerText } from "@/components/features/social/spoiler-text";
import type { ActivityItem } from "@/lib/social/constants";
import { posterUrl } from "@/lib/tmdb/config";
import { useFormat } from "./use-format";

export function ActivityList({ items }: { items: ActivityItem[] }) {
  const { t } = useTranslate();
  const format = useFormat();

  if (!items.length) {
    return <p className='text-sm text-muted-foreground'>{t("sections.no_activity")}</p>;
  }

  return (
    <ul className='divide-y divide-border/50'>
      {items.map(item => (
        <li key={item.key} className='flex gap-3 py-3'>
          <Link
            href={item.href}
            className='h-18 w-12 shrink-0 overflow-hidden rounded'
            tabIndex={-1}
          >
            <MediaImage src={posterUrl(item.posterPath, "w92")} alt='' />
          </Link>
          <div className='min-w-0 flex-1 space-y-0.5'>
            <p className='text-xs text-muted-foreground'>
              {t(`sections.activity_${item.type}`, { count: item.count })}
              {" · "}
              {format.date(item.at)}
            </p>
            <Link href={item.href} className='block truncate text-sm font-medium hover:underline'>
              {item.title}
            </Link>
            {item.type === "episodes" ? (
              <p className='text-xs text-muted-foreground'>
                {item.episodeHidden
                  ? t("spoilers.episode_hidden")
                  : format.episode(item.season, item.episode)}
              </p>
            ) : null}
            {item.rating !== null ? (
              <p className='flex items-center gap-1 text-xs tabular-nums'>
                <Star className='size-3 fill-current text-amber-500' />
                {item.rating}/10
              </p>
            ) : null}
            {item.excerpt ? (
              <SpoilerText hidden={item.spoiler}>
                <p className='line-clamp-3 text-sm break-words text-muted-foreground'>
                  {item.excerpt}
                </p>
              </SpoilerText>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
