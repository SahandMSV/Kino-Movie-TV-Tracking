"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { Pencil, Share2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { POSTER_GRID, PosterTile } from "@/components/features/profile/poster-tile";
import { TitlePicker } from "@/components/features/profile/title-picker";
import { useProfileAction } from "@/components/features/profile/use-profile-action";
import { RelationshipActions } from "@/components/features/social/relationship-actions";
import { UserAvatar } from "@/components/features/social/user-avatar";
import { Button } from "@/components/ui/button";
import { deleteList, setListItem, updateList } from "@/lib/actions/lists";
import type { PersonBrief, TitleRef, Visibility } from "@/lib/social/constants";
import { ListForm } from "./list-form";

type ListDetailProps = {
  list: {
    id: string;
    name: string;
    description: string | null;
    visibility: Visibility | null;
    featured: boolean;
    items: TitleRef[];
  };
  owner: PersonBrief;
};

export function ListDetail({ list, owner }: ListDetailProps) {
  const { t } = useTranslate();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const { run, isPending } = useProfileAction();
  const isSelf = owner.relationship.isSelf;

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: list.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success(t("social.link_copied"));
      }
    } catch {
      return;
    }
  };

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Link href={`/@${owner.username}`} className='flex items-center gap-3'>
          <UserAvatar name={owner.name} image={owner.image} className='size-9' />
          <span className='text-sm'>
            <span className='block font-medium'>{owner.name}</span>
            <span className='block text-xs text-muted-foreground'>@{owner.username}</span>
          </span>
        </Link>
        <div className='flex items-center gap-2'>
          <Button variant='outline' size='icon-sm' onClick={share} aria-label={t("lists.share")}>
            <Share2 />
          </Button>
          {isSelf ? (
            <>
              <Button variant='outline' size='sm' onClick={() => setEditing(!editing)}>
                <Pencil />
                {t("sections.edit")}
              </Button>
              <Button
                variant='destructive'
                size='sm'
                disabled={isPending}
                onClick={() => {
                  if (!window.confirm(t("lists.delete_confirm"))) return;
                  run(
                    () => deleteList(list.id),
                    () => router.push(`/@${owner.username}/lists`),
                  );
                }}
              >
                <Trash2 />
                {t("lists.delete")}
              </Button>
            </>
          ) : (
            <RelationshipActions
              userId={owner.id}
              username={owner.username}
              relationship={owner.relationship}
            />
          )}
        </div>
      </div>

      {editing ? (
        <ListForm
          initial={{
            name: list.name,
            description: list.description ?? "",
            visibility: list.visibility,
            featured: list.featured,
          }}
          submitLabel={t("lists.save")}
          onCancel={() => setEditing(false)}
          onSubmit={async values => {
            const res = await updateList(list.id, values);
            if (res.error) {
              toast.error(t("social.error_failed"));
              return;
            }
            setEditing(false);
            router.refresh();
          }}
        />
      ) : (
        <div>
          <h1 className='text-3xl font-semibold tracking-tight break-words'>{list.name}</h1>
          {list.description ? (
            <p className='mt-1 text-sm break-words whitespace-pre-line text-muted-foreground'>
              {list.description}
            </p>
          ) : null}
        </div>
      )}

      {isSelf ? (
        <TitlePicker
          placeholder={t("lists.add_title")}
          disabled={isPending}
          onPick={item => run(() => setListItem(list.id, item, true))}
        />
      ) : null}

      {!list.items.length ? (
        <p className='text-sm text-muted-foreground'>{t("lists.no_items")}</p>
      ) : (
        <div className={POSTER_GRID}>
          {list.items.map(item => (
            <PosterTile key={`${item.mediaType}:${item.tmdbId}`} item={item}>
              {isSelf ? (
                <Button
                  variant='outline'
                  size='icon-xs'
                  disabled={isPending}
                  aria-label={t("sections.remove")}
                  onClick={() => run(() => setListItem(list.id, item, false))}
                >
                  <X />
                </Button>
              ) : null}
            </PosterTile>
          ))}
        </div>
      )}
    </div>
  );
}
