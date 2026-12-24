"use client";

import { useTranslate } from "@tolgee/react";
import type { ProfileStats, StatKey } from "@/lib/social/constants";
import { useFormat } from "./use-format";

const TILES = ["movies", "shows", "episodes", "watchTime", "averageRating"] as const;

export function StatTiles({ stats }: { stats: ProfileStats }) {
  const { t } = useTranslate();
  const format = useFormat();
  const visible: StatKey[] = stats.visible;

  const value = (key: (typeof TILES)[number]) => {
    if (key === "watchTime") return format.duration(stats.watchTime);
    if (key === "averageRating") return stats.averageRating?.toFixed(1) ?? "—";
    return stats[key].toLocaleString(format.language);
  };

  return (
    <dl className='grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5'>
      {TILES.filter(key => visible.includes(key)).map(key => (
        <div key={key} className='rounded-xl border border-border/60 p-3'>
          <dt className='text-xs text-muted-foreground'>{t(`stats.${key}`)}</dt>
          <dd className='mt-1 text-lg font-semibold tabular-nums'>{value(key)}</dd>
        </div>
      ))}
    </dl>
  );
}
