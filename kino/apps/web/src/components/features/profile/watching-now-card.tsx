"use client";

import Link from "next/link";
import { useTolgee, useTranslate } from "@tolgee/react";
import { Play } from "lucide-react";
import { MediaImage } from "@/components/common/media-image";
import { VisibilitySelect } from "@/components/features/social/visibility-select";
import { Button } from "@/components/ui/button";
import { endWatchingNow, setWatchingNowVisibility, startWatchingNow } from "@/lib/actions/profile";
import type { WatchingNow } from "@/lib/social/constants";
import { posterUrl } from "@/lib/tmdb/config";
import { TitlePicker } from "./title-picker";
import { useProfileAction } from "./use-profile-action";

export function WatchingNowCard({
  status,
  isSelf,
}: {
  status: WatchingNow | null;
  isSelf: boolean;
}) {
  const { t } = useTranslate();
  const language = useTolgee(["language"]).getLanguage() ?? "en";
  const { run, isPending } = useProfileAction();

  if (!status && !isSelf) return null;

  return (
    <section className='space-y-3 rounded-xl border border-border/60 p-4'>
      <h2 className='flex items-center gap-2 text-sm font-semibold'>
        <Play className='size-3.5' />
        {t("watching.title")}
      </h2>

      {status ? (
        <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <Link
            href={`/${status.mediaType}/${status.tmdbId}`}
            className='flex min-w-0 items-center gap-3'
          >
            <span className='h-16 w-11 shrink-0 overflow-hidden rounded'>
              <MediaImage src={posterUrl(status.posterPath, "w92")} alt='' />
            </span>
            <span className='min-w-0'>
              <span className='block truncate text-sm font-medium'>{status.title}</span>
              {isSelf ? (
                <span className='block text-xs text-muted-foreground' suppressHydrationWarning>
                  {t("watching.until", {
                    time: new Date(status.expiresAt).toLocaleTimeString(language, {
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                  })}
                </span>
              ) : null}
            </span>
          </Link>
          {isSelf ? (
            <div className='flex flex-wrap items-center gap-2'>
              <VisibilitySelect
                value={status.visibility}
                disabled={isPending}
                onChange={value => run(() => setWatchingNowVisibility(value))}
              />
              <Button
                size='sm'
                variant='outline'
                disabled={isPending}
                onClick={() => run(endWatchingNow)}
              >
                {t("watching.end")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <TitlePicker
          placeholder={t("watching.pick")}
          disabled={isPending}
          onPick={item => run(() => startWatchingNow({ ...item, visibility: null }))}
        />
      )}
    </section>
  );
}
