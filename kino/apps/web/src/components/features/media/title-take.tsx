"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { Check, Play, Plus, Star } from "lucide-react";
import { toast } from "sonner";
import { useProfileAction } from "@/components/features/profile/use-profile-action";
import { VisibilitySelect } from "@/components/features/social/visibility-select";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createList, setListItem } from "@/lib/actions/lists";
import { endWatchingNow, setWatchingNowVisibility, startWatchingNow } from "@/lib/actions/profile";
import { deleteReview, saveReview } from "@/lib/actions/reviews";
import { setRatingAndNotes } from "@/lib/actions/tracking";
import type { TitleCommunityData } from "@/lib/social/community";
import type { TitleRef, Visibility } from "@/lib/social/constants";
import { cn } from "@/lib/utils";

type TitleTakeProps = {
  title: TitleRef;
  mine: NonNullable<TitleCommunityData["mine"]>;
};

export function TitleTake({ title, mine }: TitleTakeProps) {
  const { t } = useTranslate();
  const router = useRouter();
  const { run, isPending } = useProfileAction();
  const [isRating, startRating] = useTransition();
  const [rating, setRating] = useState(mine.rating);
  const [body, setBody] = useState(mine.review?.body ?? "");
  const [visibility, setVisibility] = useState<Visibility | null>(mine.review?.visibility ?? null);
  const [spoiler, setSpoiler] = useState(mine.review?.spoiler ?? false);
  const [newList, setNewList] = useState<string | null>(null);
  const { tmdbId, mediaType } = title;

  const rate = (value: number) => {
    const next = rating === value ? null : value;
    startRating(async () => {
      const res = await setRatingAndNotes({ tmdbId, mediaType, rating: next });
      if (res.error) {
        toast.error(t("community.rate_hint"));
        return;
      }
      setRating(res.rating ?? null);
      router.refresh();
    });
  };

  return (
    <div className='space-y-4 rounded-xl border border-border/60 p-4'>
      <div className='space-y-1'>
        <p className='text-sm font-medium'>{t("community.your_rating")}</p>
        <div className='flex flex-wrap items-center gap-0.5'>
          {Array.from({ length: 10 }, (_, i) => i + 1).map(value => (
            <button
              key={value}
              type='button'
              disabled={isRating}
              onClick={() => rate(value)}
              aria-label={t("community.rate", { value })}
              aria-pressed={rating === value}
              className={cn(
                "rounded p-0.5",
                rating !== null && value <= rating
                  ? "text-amber-500"
                  : "text-muted-foreground/40 hover:text-amber-500/70",
              )}
            >
              <Star
                className={cn("size-5", rating !== null && value <= rating && "fill-current")}
                strokeWidth={1.5}
              />
            </button>
          ))}
          {rating !== null ? (
            <span className='ml-2 text-sm text-muted-foreground tabular-nums'>{rating}/10</span>
          ) : null}
        </div>
      </div>

      <div className='flex flex-wrap items-center gap-2'>
        {mine.watching ? (
          <>
            <Button
              size='sm'
              variant='secondary'
              disabled={isPending}
              onClick={() => run(endWatchingNow)}
            >
              <Play />
              {t("watching.end")}
            </Button>
            <VisibilitySelect
              value={mine.watching.visibility}
              disabled={isPending}
              onChange={value => run(() => setWatchingNowVisibility(value))}
            />
          </>
        ) : (
          <Button
            size='sm'
            variant='outline'
            disabled={isPending}
            onClick={() =>
              run(
                () => startWatchingNow({ ...title, visibility: null }),
                () => toast.success(t("watching.started")),
              )
            }
          >
            <Play />
            {t("watching.start")}
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Plus />
            {t("lists.add_to_list")}
          </DropdownMenuTrigger>
          <DropdownMenuContent className='w-56'>
            {mine.lists.map(list => (
              <DropdownMenuItem
                key={list.id}
                onClick={() => run(() => setListItem(list.id, title, !list.contains))}
              >
                <Check className={cn(!list.contains && "opacity-0")} />
                <span className='truncate'>{list.name}</span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem onClick={() => setNewList("")}>
              <Plus />
              {t("lists.new")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {newList !== null ? (
        <form
          className='flex gap-2'
          onSubmit={e => {
            e.preventDefault();
            run(
              () => createList({ name: newList, item: title }),
              () => setNewList(null),
            );
          }}
        >
          <input
            value={newList}
            onChange={e => setNewList(e.target.value)}
            placeholder={t("lists.name")}
            aria-label={t("lists.name")}
            maxLength={80}
            className='h-8 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-2.5 text-sm'
          />
          <Button type='submit' size='sm' disabled={isPending || !newList.trim()}>
            {t("lists.create")}
          </Button>
          <Button type='button' size='sm' variant='ghost' onClick={() => setNewList(null)}>
            {t("lists.cancel")}
          </Button>
        </form>
      ) : null}

      <div className='space-y-2'>
        <p className='text-sm font-medium'>{t("community.your_review")}</p>
        <Textarea
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder={t("community.review_placeholder")}
          aria-label={t("community.your_review")}
          maxLength={5000}
          rows={3}
        />
        <div className='flex flex-wrap items-center gap-2'>
          <VisibilitySelect value={visibility} onChange={setVisibility} />
          <label className='flex items-center gap-2 text-sm'>
            <Switch checked={spoiler} onCheckedChange={setSpoiler} />
            {t("spoilers.contains")}
          </label>
          <Button
            size='sm'
            disabled={isPending || !body.trim()}
            onClick={() =>
              run(
                () => saveReview({ ...title, body, visibility, spoiler }),
                () => toast.success(t("settings.saved")),
              )
            }
          >
            {mine.review ? t("community.update_review") : t("community.publish")}
          </Button>
          {mine.review ? (
            <Button
              size='sm'
              variant='ghost'
              disabled={isPending}
              onClick={() => {
                if (!window.confirm(t("community.delete_confirm"))) return;
                run(
                  () => deleteReview({ tmdbId, mediaType }),
                  () => setBody(""),
                );
              }}
            >
              {t("community.delete_review")}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
