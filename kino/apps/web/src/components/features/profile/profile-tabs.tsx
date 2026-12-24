"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import { buttonVariants } from "@/components/ui/button";
import { PROFILE_TABS, type ProfileTab } from "@/lib/social/constants";

export function ProfileTabs({ username, active }: { username: string; active: ProfileTab | null }) {
  const { t } = useTranslate();

  return (
    <nav className='flex scrollbar-none gap-1 overflow-x-auto border-b border-border/50 pb-2'>
      {PROFILE_TABS.map(tab => (
        <Link
          key={tab}
          href={tab === "overview" ? `/@${username}` : `/@${username}/${tab}`}
          aria-current={active === tab ? "page" : undefined}
          className={buttonVariants({
            variant: active === tab ? "secondary" : "ghost",
            size: "sm",
          })}
        >
          {t(`sections.tab_${tab}`)}
        </Link>
      ))}
    </nav>
  );
}
