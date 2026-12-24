"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import { MediaImage } from "@/components/common/media-image";
import type { ListSummary } from "@/lib/social/constants";
import { posterUrl } from "@/lib/tmdb/config";

export function ListCards({ lists, showOwner }: { lists: ListSummary[]; showOwner?: boolean }) {
  const { t } = useTranslate();

  return (
    <ul className='grid gap-3 sm:grid-cols-2'>
      {lists.map(list => (
        <li key={list.id} className='space-y-2 rounded-xl border border-border/60 p-3'>
          <Link href={`/lists/${list.id}`} className='block space-y-2'>
            <div className='grid grid-cols-4 gap-1.5'>
              {[0, 1, 2, 3].map(i => (
                <div key={i} className='aspect-2/3 overflow-hidden rounded bg-muted'>
                  {list.posters[i] ? (
                    <MediaImage src={posterUrl(list.posters[i], "w92")} alt='' />
                  ) : null}
                </div>
              ))}
            </div>
            <p className='truncate text-sm font-medium'>{list.name}</p>
          </Link>
          <p className='truncate text-xs text-muted-foreground'>
            {t("lists.count", { count: list.count })}
            {showOwner ? (
              <>
                {" · "}
                <Link href={`/@${list.owner.username}`} className='hover:underline'>
                  {list.owner.name}
                </Link>
              </>
            ) : null}
          </p>
        </li>
      ))}
    </ul>
  );
}
