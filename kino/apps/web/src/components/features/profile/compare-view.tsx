"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import type { Comparison } from "@/lib/social/compare";
import type { TitleRef } from "@/lib/social/constants";
import { POSTER_GRID, PosterTile } from "./poster-tile";

export function CompareView({ name, comparison }: { name: string; comparison: Comparison }) {
  const { t } = useTranslate();
  const { favorites, rated, averageDifference, genres, watchlist } = comparison;

  const posters = (title: string, items: TitleRef[]) =>
    items.length ? (
      <section className='space-y-3'>
        <h2 className='text-lg font-semibold tracking-tight'>{title}</h2>
        <div className={POSTER_GRID}>
          {items.map(item => (
            <PosterTile key={`${item.mediaType}:${item.tmdbId}`} item={item} />
          ))}
        </div>
      </section>
    ) : null;

  const empty = !favorites.length && !rated.length && !genres.length && !watchlist.length;

  return (
    <div className='space-y-8'>
      <h2 className='text-xl font-semibold tracking-tight'>{t("compare.title", { name })}</h2>

      {empty ? <p className='text-sm text-muted-foreground'>{t("compare.empty")}</p> : null}

      {posters(t("compare.favorites"), favorites)}

      {genres.length ? (
        <section className='space-y-2'>
          <h2 className='text-lg font-semibold tracking-tight'>{t("compare.genres")}</h2>
          <p className='text-sm'>{genres.join(" · ")}</p>
        </section>
      ) : null}

      {rated.length ? (
        <section className='space-y-2'>
          <h2 className='text-lg font-semibold tracking-tight'>{t("compare.rated")}</h2>
          <p className='text-sm text-muted-foreground'>
            {averageDifference === null
              ? t("compare.small_sample")
              : t("compare.average_difference", { value: averageDifference.toFixed(1) })}
          </p>
          <ul className='divide-y divide-border/40'>
            {rated.map(item => (
              <li
                key={`${item.mediaType}:${item.tmdbId}`}
                className='flex items-center justify-between gap-3 py-2 text-sm'
              >
                <Link
                  href={`/${item.mediaType}/${item.tmdbId}`}
                  className='min-w-0 truncate hover:underline'
                >
                  {item.title}
                </Link>
                <span className='shrink-0 text-xs text-muted-foreground tabular-nums'>
                  {t("compare.ratings", { mine: item.mine, theirs: item.theirs, name })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {posters(t("compare.watchlist"), watchlist)}
    </div>
  );
}
