"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import type {
  ActivityItem,
  ListSummary,
  ProfileStats,
  TitleRef,
  WatchedItem,
  WatchingNow,
} from "@/lib/social/constants";
import { ActivityList } from "./activity-list";
import { FavoritesSection } from "./favorites-section";
import { ListCards } from "./list-cards";
import { POSTER_GRID, PosterTile } from "./poster-tile";
import { StatTiles } from "./stat-tiles";
import { useFormat } from "./use-format";
import { WatchingNowCard } from "./watching-now-card";

type OverviewViewProps = {
  username: string;
  isSelf: boolean;
  favorites: TitleRef[];
  watchingNow: WatchingNow | null;
  currentlyWatching: WatchedItem[];
  activity: ActivityItem[];
  stats: ProfileStats;
  lists: ListSummary[];
};

export function OverviewView({
  username,
  isSelf,
  favorites,
  watchingNow,
  currentlyWatching,
  activity,
  stats,
  lists,
}: OverviewViewProps) {
  const { t } = useTranslate();
  const format = useFormat();

  const heading = (title: string, tab?: string) => (
    <div className='flex items-baseline justify-between gap-3'>
      <h2 className='text-lg font-semibold tracking-tight'>{title}</h2>
      {tab ? (
        <Link
          href={`/@${username}/${tab}`}
          className='text-sm text-muted-foreground hover:underline'
        >
          {t("sections.view_all")}
        </Link>
      ) : null}
    </div>
  );

  return (
    <div className='space-y-10'>
      <WatchingNowCard status={watchingNow} isSelf={isSelf} />
      <FavoritesSection favorites={favorites} isSelf={isSelf} />

      {currentlyWatching.length ? (
        <section className='space-y-3'>
          {heading(t("sections.currently_watching"))}
          <div className={POSTER_GRID}>
            {currentlyWatching.map(item => (
              <PosterTile
                key={item.key}
                item={item}
                caption={
                  item.episodeHidden
                    ? t("spoilers.episode_hidden")
                    : format.episode(item.season, item.episode)
                }
              />
            ))}
          </div>
        </section>
      ) : null}

      {stats.visible.length ? (
        <section className='space-y-3'>
          {heading(t("sections.tab_stats"), "stats")}
          <StatTiles stats={stats} />
        </section>
      ) : null}

      <section className='space-y-3'>
        {heading(t("sections.recent_activity"), "activity")}
        <ActivityList items={activity} />
      </section>

      {lists.length ? (
        <section className='space-y-3'>
          {heading(t("sections.featured_lists"), "lists")}
          <ListCards lists={lists} />
        </section>
      ) : null}
    </div>
  );
}
