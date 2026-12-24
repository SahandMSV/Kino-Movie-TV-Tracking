"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import { buttonVariants } from "@/components/ui/button";
import type { ActivityItem } from "@/lib/social/constants";
import { ActivityList } from "./activity-list";

type ActivityViewProps = {
  items: ActivityItem[];
  nextHref: string | null;
};

export function ActivityView({ items, nextHref }: ActivityViewProps) {
  const { t } = useTranslate();

  return (
    <div className='space-y-4'>
      <ActivityList items={items} />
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
