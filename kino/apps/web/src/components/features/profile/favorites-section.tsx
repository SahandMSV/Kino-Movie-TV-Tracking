"use client";

import { useState } from "react";
import { useTranslate } from "@tolgee/react";
import { ArrowLeft, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setFavorites } from "@/lib/actions/profile";
import { MAX_FAVORITES, type TitleRef } from "@/lib/social/constants";
import { POSTER_GRID, PosterTile } from "./poster-tile";
import { TitlePicker } from "./title-picker";
import { useProfileAction } from "./use-profile-action";

const keyOf = (item: TitleRef) => `${item.mediaType}:${item.tmdbId}`;

export function FavoritesSection({
  favorites,
  isSelf,
}: {
  favorites: TitleRef[];
  isSelf: boolean;
}) {
  const { t } = useTranslate();
  const [editing, setEditing] = useState(false);
  const { run, isPending } = useProfileAction();

  if (!favorites.length && !isSelf) return null;

  const save = (next: TitleRef[]) => run(() => setFavorites(next));

  const add = (item: TitleRef) => {
    if (favorites.some(f => keyOf(f) === keyOf(item))) return;
    if (favorites.filter(f => f.mediaType === item.mediaType).length >= MAX_FAVORITES) {
      toast.error(t("sections.favorites_full", { count: MAX_FAVORITES }));
      return;
    }
    save([...favorites, item]);
  };

  const moveEarlier = (item: TitleRef) => {
    const index = favorites.indexOf(item);
    const previous = favorites.slice(0, index).findLastIndex(f => f.mediaType === item.mediaType);
    if (previous < 0) return;
    const next = [...favorites];
    [next[previous], next[index]] = [next[index], next[previous]];
    save(next);
  };

  return (
    <section className='space-y-3'>
      <div className='flex items-center justify-between'>
        <h2 className='text-lg font-semibold tracking-tight'>{t("sections.favorites")}</h2>
        {isSelf ? (
          <Button variant='ghost' size='sm' onClick={() => setEditing(!editing)}>
            <Pencil />
            {editing ? t("sections.done") : t("sections.edit")}
          </Button>
        ) : null}
      </div>

      {editing ? (
        <TitlePicker onPick={add} placeholder={t("sections.add_favorite")} disabled={isPending} />
      ) : null}

      {!favorites.length ? (
        <p className='text-sm text-muted-foreground'>{t("sections.no_favorites")}</p>
      ) : (
        (["movie", "tv"] as const).map(type => {
          const items = favorites.filter(f => f.mediaType === type);
          if (!items.length) return null;
          return (
            <div key={type} className='space-y-2'>
              <h3 className='text-xs font-medium text-muted-foreground'>
                {t(`sections.favorite_${type}`)}
              </h3>
              <div className={POSTER_GRID}>
                {items.map((item, index) => (
                  <PosterTile key={keyOf(item)} item={item}>
                    {editing ? (
                      <div className='flex gap-1'>
                        <Button
                          variant='outline'
                          size='icon-xs'
                          disabled={isPending || index === 0}
                          aria-label={t("sections.move_earlier")}
                          onClick={() => moveEarlier(item)}
                        >
                          <ArrowLeft />
                        </Button>
                        <Button
                          variant='outline'
                          size='icon-xs'
                          disabled={isPending}
                          aria-label={t("sections.remove")}
                          onClick={() => save(favorites.filter(f => f !== item))}
                        >
                          <X />
                        </Button>
                      </div>
                    ) : null}
                  </PosterTile>
                ))}
              </div>
            </div>
          );
        })
      )}
    </section>
  );
}
