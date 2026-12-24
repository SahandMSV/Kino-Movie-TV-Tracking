"use client";

import { useTranslate } from "@tolgee/react";
import type { ProfileStats, StatKey } from "@/lib/social/constants";
import { StatTiles } from "./stat-tiles";
import { useFormat } from "./use-format";

function Bars({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map(r => r.count));

  return (
    <section className='space-y-2 rounded-xl border border-border/60 p-4'>
      <h2 className='text-sm font-semibold'>{title}</h2>
      <ul className='space-y-1.5'>
        {rows.map(row => (
          <li
            key={row.label}
            className='grid grid-cols-[8rem_1fr_2.5rem] items-center gap-2 text-xs'
          >
            <span className='truncate' title={row.label}>
              {row.label}
            </span>
            <span className='h-2 overflow-hidden rounded-full bg-muted'>
              <span
                className='block h-full rounded-full bg-primary'
                style={{ width: `${(row.count / max) * 100}%` }}
              />
            </span>
            <span className='text-right text-muted-foreground tabular-nums'>{row.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StatsView({ stats }: { stats: ProfileStats }) {
  const { t } = useTranslate();
  const format = useFormat();

  if (!stats.visible.length) {
    return <p className='text-sm text-muted-foreground'>{t("stats.hidden")}</p>;
  }

  const has = (key: StatKey) => stats.visible.includes(key);
  const charts: { title: string; rows: { label: string; count: number }[]; show: boolean }[] = [
    {
      title: t("stats.distribution"),
      rows: stats.distribution.map((count, i) => ({ label: `${i + 1}/10`, count })),
      show: has("distribution"),
    },
    { title: t("stats.genres"), rows: stats.genres, show: has("genres") },
    { title: t("stats.decades"), rows: stats.decades, show: has("decades") },
    {
      title: t("stats.languages"),
      rows: stats.languages.map(r => ({
        ...r,
        label: format.regionName(r.label, "language"),
      })),
      show: has("languages"),
    },
    {
      title: t("stats.countries"),
      rows: stats.countries.map(r => ({ ...r, label: format.regionName(r.label, "region") })),
      show: has("languages"),
    },
    { title: t("stats.actors"), rows: stats.actors, show: has("actors") },
    { title: t("stats.directors"), rows: stats.directors, show: has("directors") },
    {
      title: t("stats.patterns"),
      rows: stats.patterns.map(r => ({ ...r, label: format.month(r.label) })),
      show: has("patterns"),
    },
  ];

  return (
    <div className='space-y-4'>
      {stats.pending > 0 ? (
        <p className='text-xs text-muted-foreground'>
          {t("stats.pending", { count: stats.pending })}
        </p>
      ) : null}
      <StatTiles stats={stats} />
      <div className='grid gap-3 md:grid-cols-2'>
        {charts
          .filter(chart => chart.show && chart.rows.length)
          .map(chart => (
            <Bars key={chart.title} title={chart.title} rows={chart.rows} />
          ))}
      </div>
    </div>
  );
}
