"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import { buttonVariants } from "@/components/ui/button";
import { FRIENDS_TABS, type FriendsTab } from "@/lib/social/constants";
import { cn } from "@/lib/utils";
import { PeopleList } from "./people-list";

type FriendsViewProps = {
  tab: FriendsTab;
  query: string;
  counts: Record<"friends" | "following" | "followers" | "requests", number>;
};

export function FriendsView({ tab, query, counts }: FriendsViewProps) {
  const { t } = useTranslate();

  return (
    <div className='space-y-6'>
      <div>
        <h1 className='text-3xl font-semibold tracking-tight'>{t("social.people")}</h1>
        <p className='text-muted-foreground mt-1 text-sm'>{t("social.people_subtitle")}</p>
      </div>

      <nav className='flex scrollbar-none gap-1 overflow-x-auto'>
        {FRIENDS_TABS.map(value => (
          <Link
            key={value}
            href={`/friends?tab=${value}`}
            aria-current={tab === value ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: tab === value ? "secondary" : "ghost", size: "sm" }),
            )}
          >
            {t(`social.tab_${value}`)}
            {value !== "find" ? (
              <span className='text-muted-foreground tabular-nums'>{counts[value]}</span>
            ) : null}
          </Link>
        ))}
      </nav>

      {tab === "requests" ? (
        <div className='space-y-8'>
          <section className='space-y-2'>
            <h2 className='text-muted-foreground text-sm font-medium'>{t("social.incoming")}</h2>
            <PeopleList key='incoming' list='incoming' />
          </section>
          <section className='space-y-2'>
            <h2 className='text-muted-foreground text-sm font-medium'>{t("social.outgoing")}</h2>
            <PeopleList key='outgoing' list='outgoing' />
          </section>
        </div>
      ) : tab === "find" ? (
        <PeopleList key={`find-${query}`} list='search' initialQuery={query} />
      ) : (
        <PeopleList key={tab} list={tab} />
      )}
    </div>
  );
}
