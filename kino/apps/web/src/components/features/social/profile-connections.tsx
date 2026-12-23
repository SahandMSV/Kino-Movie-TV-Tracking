"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import { ArrowLeft } from "lucide-react";
import type { ProfileList } from "@/lib/social/constants";
import { PeopleList } from "./people-list";

export function ProfileConnections({ username, list }: { username: string; list: ProfileList }) {
  const { t } = useTranslate();

  return (
    <div className='space-y-6'>
      <div className='space-y-2'>
        <Link
          href={`/@${username}`}
          className='text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm'
        >
          <ArrowLeft className='size-3.5' />@{username}
        </Link>
        <h1 className='text-2xl font-semibold tracking-tight'>{t(`social.tab_${list}`)}</h1>
      </div>
      <PeopleList key={list} list={list} username={username} />
    </div>
  );
}
