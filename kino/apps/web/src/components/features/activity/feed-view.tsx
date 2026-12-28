"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setHiddenActivityTypes } from "@/lib/actions/feed";
import {
  ACTIVITY_TYPES,
  FEED_FILTERS,
  type ActivityType,
  type FeedFilter,
  type FeedItem,
} from "@/lib/social/constants";
import { FeedCard } from "./feed-card";

type FeedViewProps = {
  filter: FeedFilter;
  items: FeedItem[];
  hiddenTypes: ActivityType[];
  following: number;
  nextHref: string | null;
};

export function FeedView({ filter, items, hiddenTypes, following, nextHref }: FeedViewProps) {
  const { t } = useTranslate();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const toggle = (type: ActivityType, visible: boolean) => {
    const next = visible ? hiddenTypes.filter(v => v !== type) : [...hiddenTypes, type];
    startTransition(async () => {
      const res = await setHiddenActivityTypes(next);
      if (res.error) toast.error(t("social.error_failed"));
      router.refresh();
    });
  };

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-3xl font-semibold tracking-tight'>{t("feed.title")}</h1>
        <p className='mt-1 text-sm text-muted-foreground'>{t("feed.subtitle")}</p>
      </div>

      <div className='flex items-center justify-between gap-2'>
        <nav className='flex scrollbar-none min-w-0 gap-1 overflow-x-auto'>
          {FEED_FILTERS.map(value => (
            <Link
              key={value}
              href={`/activity?filter=${value}`}
              aria-current={filter === value ? "page" : undefined}
              className={buttonVariants({
                variant: filter === value ? "secondary" : "ghost",
                size: "sm",
              })}
            >
              {t(`feed.filter_${value}`)}
            </Link>
          ))}
        </nav>

        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={isPending}
            aria-label={t("feed.types")}
            className={buttonVariants({ variant: "outline", size: "icon-sm" })}
          >
            <SlidersHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='w-56'>
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t("feed.types")}</DropdownMenuLabel>
              {ACTIVITY_TYPES.map(type => (
                <DropdownMenuCheckboxItem
                  key={type}
                  checked={!hiddenTypes.includes(type)}
                  onCheckedChange={checked => toggle(type, checked)}
                >
                  {t(`feed.type_${type}`)}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {items.length ? (
        <ul className='space-y-3'>
          {items.map(item => (
            <FeedCard key={item.key} item={item} />
          ))}
        </ul>
      ) : (
        <div className='space-y-3 py-10 text-center'>
          <p className='text-sm text-muted-foreground'>
            {following ? t("feed.empty") : t("feed.empty_following")}
          </p>
          <Link
            href='/friends?tab=find'
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("feed.find_people")}
          </Link>
        </div>
      )}

      {nextHref ? (
        <div className='flex justify-center'>
          <Link
            href={nextHref}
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
