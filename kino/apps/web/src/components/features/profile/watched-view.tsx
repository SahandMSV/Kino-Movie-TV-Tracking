"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { Star } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  WATCHED_SORTS,
  WATCHED_TYPES,
  type WatchedItem,
  type WatchedSort,
  type WatchedType,
} from "@/lib/social/constants";
import { POSTER_GRID, PosterTile } from "./poster-tile";
import { useFormat } from "./use-format";

export type WatchedParams = {
  type: WatchedType;
  sort: WatchedSort;
  view: "grid" | "diary";
  query: string;
  limit: number;
};

type WatchedViewProps = {
  username: string;
  params: WatchedParams;
  items: WatchedItem[];
  total: number;
  hasMore: boolean;
};

export function WatchedView({ username, params, items, total, hasMore }: WatchedViewProps) {
  const { t } = useTranslate();
  const router = useRouter();
  const format = useFormat();

  const href = (patch: Partial<WatchedParams>) => {
    const next = { ...params, limit: 60, ...patch };
    const search = new URLSearchParams({ type: next.type, sort: next.sort, view: next.view });
    if (next.query) search.set("q", next.query);
    if (next.limit !== 60) search.set("n", String(next.limit));
    return `/@${username}/watched?${search}`;
  };

  const chips = <T extends string>(
    values: readonly T[],
    active: T,
    key: "type" | "sort" | "view",
  ) => (
    <div className='flex flex-wrap gap-1'>
      {values.map(value => (
        <Link
          key={value}
          href={href({ [key]: value })}
          scroll={false}
          aria-current={active === value ? "true" : undefined}
          className={buttonVariants({
            variant: active === value ? "secondary" : "ghost",
            size: "xs",
          })}
        >
          {t(`sections.${key}_${value}`)}
        </Link>
      ))}
    </div>
  );

  const list = params.view === "diary" || params.type === "episodes";

  const days = new Map<string, WatchedItem[]>();
  for (const item of items) {
    const day = params.view === "diary" && item.at ? format.dayKey(item.at) : "";
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  const groups = [...days.entries()];
  if (params.view === "diary") groups.sort(([a], [b]) => b.localeCompare(a));

  const row = (item: WatchedItem) => (
    <li key={item.key} className='flex items-center justify-between gap-3 py-2 text-sm'>
      <Link href={`/${item.mediaType}/${item.tmdbId}`} className='min-w-0 truncate hover:underline'>
        {item.title}
        {item.season !== null || item.episodeHidden ? (
          <span className='text-muted-foreground'>
            {" "}
            ·{" "}
            {item.episodeHidden
              ? t("spoilers.episode_hidden")
              : format.episode(item.season, item.episode)}
          </span>
        ) : null}
      </Link>
      <span className='shrink-0 text-xs text-muted-foreground tabular-nums'>
        {item.rating !== null ? `${item.rating}/10` : null}
        {item.rating !== null && item.at && params.view !== "diary" ? " · " : null}
        {item.at && params.view !== "diary" ? format.date(item.at) : null}
      </span>
    </li>
  );

  return (
    <div className='space-y-4'>
      <form
        className='flex gap-2'
        onSubmit={e => {
          e.preventDefault();
          const query = String(new FormData(e.currentTarget).get("q") ?? "");
          router.push(href({ query }), { scroll: false });
        }}
      >
        <Input
          key={params.query}
          name='q'
          defaultValue={params.query}
          placeholder={t("sections.search_titles")}
          aria-label={t("sections.search_titles")}
          maxLength={80}
        />
        <Button type='submit' variant='outline'>
          {t("sections.search")}
        </Button>
      </form>

      <div className='flex flex-wrap gap-x-6 gap-y-2'>
        {chips(WATCHED_TYPES, params.type, "type")}
        {params.view === "grid" ? chips(WATCHED_SORTS, params.sort, "sort") : null}
        {chips(["grid", "diary"] as const, params.view, "view")}
      </div>

      <p className='text-xs text-muted-foreground'>{t("sections.results", { count: total })}</p>

      {!items.length ? (
        <p className='py-6 text-center text-sm text-muted-foreground'>
          {t("sections.nothing_here")}
        </p>
      ) : list ? (
        groups.map(([day, dayItems]) => (
          <section key={day || "all"}>
            {params.view === "diary" ? (
              <h2 className='border-b border-border/50 pb-1 text-sm font-semibold'>
                {day ? format.day(day) : t("sections.no_date")}
              </h2>
            ) : null}
            <ul className='divide-y divide-border/40'>{dayItems.map(row)}</ul>
          </section>
        ))
      ) : (
        <div className={POSTER_GRID}>
          {items.map(item => (
            <PosterTile key={item.key} item={item}>
              {item.rating !== null ? (
                <p className='flex items-center gap-1 text-xs tabular-nums'>
                  <Star className='size-3 fill-current text-amber-500' />
                  {item.rating}
                </p>
              ) : null}
            </PosterTile>
          ))}
        </div>
      )}

      {hasMore ? (
        <div className='flex justify-center'>
          <Link
            href={href({ limit: params.limit + 60 })}
            scroll={false}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("social.load_more")}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
