"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { Bookmark, BookmarkCheck, MoreHorizontal, Star, UserRound, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { MediaImage } from "@/components/common/media-image";
import { useFormat } from "@/components/features/profile/use-format";
import { SpoilerText } from "@/components/features/social/spoiler-text";
import { useSocialAction } from "@/components/features/social/use-social-action";
import { UserAvatar } from "@/components/features/social/user-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { muteUser } from "@/lib/actions/social";
import { setWatchStatus } from "@/lib/actions/tracking";
import type { FeedItem } from "@/lib/social/constants";
import { posterUrl } from "@/lib/tmdb/config";

export function FeedCard({ item }: { item: FeedItem }) {
  const { t } = useTranslate();
  const router = useRouter();
  const format = useFormat();
  const { run, isPending: isMuting } = useSocialAction();
  const [isSaving, startSaving] = useTransition();
  const [saved, setSaved] = useState(false);
  const { actor } = item;

  const save = () => {
    startSaving(async () => {
      const res = await setWatchStatus({
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        status: "plan_to_watch",
        title: item.title,
        posterPath: item.posterPath,
      });
      if (res.error) {
        toast.error(t("social.error_failed"));
        return;
      }
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <li className='space-y-3 rounded-xl border border-border/60 p-4'>
      <div className='flex items-center gap-3'>
        <Link href={`/@${actor.username}`} tabIndex={-1}>
          <UserAvatar name={actor.name} image={actor.image} className='size-9' />
        </Link>
        <div className='min-w-0 flex-1'>
          <p className='truncate text-sm'>
            <Link href={`/@${actor.username}`} className='font-medium hover:underline'>
              {actor.name}
            </Link>{" "}
            <span className='text-muted-foreground'>
              {t(`feed.event_${item.type}`, { count: item.count })}
            </span>
          </p>
          <p className='text-xs text-muted-foreground'>{format.dateTime(item.at)}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t("social.more")}
            disabled={isMuting}
            className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          >
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='w-48'>
            <DropdownMenuItem onClick={() => router.push(`/@${actor.username}`)}>
              <UserRound />
              {t("social.view_profile")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => run(() => muteUser(actor.id))}>
              <VolumeX />
              {t("social.mute")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className='flex gap-3'>
        <Link href={item.href} className='h-24 w-16 shrink-0 overflow-hidden rounded' tabIndex={-1}>
          <MediaImage src={posterUrl(item.posterPath, "w185")} alt='' />
        </Link>
        <div className='min-w-0 flex-1 space-y-1'>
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
              <p className='line-clamp-4 text-sm break-words text-muted-foreground'>
                {item.excerpt}
              </p>
            </SpoilerText>
          ) : null}
          {item.canSave ? (
            <Button size='xs' variant='outline' disabled={isSaving || saved} onClick={save}>
              {saved ? <BookmarkCheck /> : <Bookmark />}
              {saved ? t("feed.saved") : t("feed.save")}
            </Button>
          ) : null}
        </div>
      </div>
    </li>
  );
}
