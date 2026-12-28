"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import { BellOff, Lock, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { listPeople } from "@/lib/actions/social";
import {
  PEOPLE_SORTS,
  type ConnectionList,
  type PeopleSort,
  type Person,
} from "@/lib/social/constants";
import { RelationshipActions } from "./relationship-actions";
import { UserAvatar } from "./user-avatar";

const PAGE_SIZE = 24;

type PeopleListProps = {
  list: ConnectionList;
  username?: string;
};

export function PeopleList({ list, username }: PeopleListProps) {
  const { t } = useTranslate();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<PeopleSort>("recent");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const requestRef = useRef(0);
  const isSearch = list === "search";

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    const res = await listPeople({ list, username, query, sort, limit });
    if (request !== requestRef.current) return;
    setPeople(res.people);
    setHasMore(res.hasMore && limit < 500);
  }, [list, username, query, sort, limit]);

  useEffect(() => {
    const handle = setTimeout(load, 250);
    return () => clearTimeout(handle);
  }, [load]);

  const sortItems = PEOPLE_SORTS.map(value => ({ value, label: t(`social.sort_${value}`) }));

  const emptyMessage = isSearch
    ? query.trim()
      ? t("social.no_results")
      : t("social.search_prompt")
    : query.trim()
      ? t("social.no_results")
      : t(`social.empty_${list}`);

  return (
    <div className='space-y-4'>
      <div className='flex flex-col gap-2 sm:flex-row'>
        <div className='relative flex-1'>
          <Search className='pointer-events-none absolute top-1/2 left-2.5 z-10 size-3.5 -translate-y-1/2 text-muted-foreground' />
          <Input
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setLimit(PAGE_SIZE);
            }}
            placeholder={isSearch ? t("social.search_members") : t("social.search_connections")}
            aria-label={isSearch ? t("social.search_members") : t("social.search_connections")}
            maxLength={80}
            className='pl-8'
          />
        </div>
        {isSearch ? null : (
          <Select
            items={sortItems}
            value={sort}
            onValueChange={value => {
              if (value !== null) setSort(value as PeopleSort);
            }}
          >
            <SelectTrigger className='w-full sm:w-48' aria-label={t("social.sort")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sortItems.map(item => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {people === null ? (
        <div className='space-y-3'>
          {[0, 1, 2].map(i => (
            <Skeleton key={i} className='h-14 w-full' />
          ))}
        </div>
      ) : people.length === 0 ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{emptyMessage}</p>
      ) : (
        <ul className='divide-y divide-border/50'>
          {people.map(person => (
            <li
              key={person.id}
              className='flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between'
            >
              <div className='flex min-w-0 items-center gap-3'>
                <Link href={`/@${person.username}`} tabIndex={-1} aria-hidden>
                  <UserAvatar name={person.name} image={person.image} />
                </Link>
                <div className='min-w-0'>
                  <div className='flex items-center gap-1.5'>
                    <Link
                      href={`/@${person.username}`}
                      className='truncate text-sm font-medium hover:underline'
                    >
                      {person.name}
                    </Link>
                    {person.isPrivate ? (
                      <Lock
                        className='size-3 shrink-0 text-muted-foreground'
                        aria-label={t("social.private_account")}
                      />
                    ) : null}
                    {person.relationship.muted ? (
                      <BellOff
                        className='size-3 shrink-0 text-muted-foreground'
                        aria-label={t("social.muted")}
                      />
                    ) : null}
                  </div>
                  <p className='truncate text-xs text-muted-foreground'>
                    @{person.username}
                    {person.relationship.followsYou ? ` · ${t("social.follows_you")}` : null}
                    {person.mutualCount > 0
                      ? ` · ${t("social.mutual_count", { count: person.mutualCount })}`
                      : null}
                  </p>
                  {person.activity ? (
                    <Link
                      href={person.activity.href}
                      className='block truncate text-xs text-muted-foreground hover:text-foreground'
                    >
                      {person.activity.kind === "watching"
                        ? t("watching.activity", { title: person.activity.title })
                        : person.activity.kind === "progress"
                          ? person.activity.episodeHidden
                            ? t("spoilers.watching_hidden", { title: person.activity.title })
                            : t("social.activity_progress", {
                                title: person.activity.title,
                                season: person.activity.season ?? 0,
                                episode: person.activity.episode ?? 0,
                              })
                          : t("social.activity_watched", { title: person.activity.title })}
                    </Link>
                  ) : null}
                </div>
              </div>

              <RelationshipActions
                userId={person.id}
                username={person.username}
                relationship={person.relationship}
                onChange={load}
              />
            </li>
          ))}
        </ul>
      )}

      {hasMore ? (
        <div className='flex justify-center'>
          <Button variant='outline' size='sm' onClick={() => setLimit(limit + PAGE_SIZE)}>
            {t("social.load_more")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
