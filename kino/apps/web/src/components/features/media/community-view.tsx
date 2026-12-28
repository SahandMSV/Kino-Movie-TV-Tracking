"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import { Star } from "lucide-react";
import { ListCards } from "@/components/features/profile/list-cards";
import { useFormat } from "@/components/features/profile/use-format";
import { RelationshipActions } from "@/components/features/social/relationship-actions";
import { SpoilerText } from "@/components/features/social/spoiler-text";
import { UserAvatar } from "@/components/features/social/user-avatar";
import type { RatedPerson, TitleCommunityData } from "@/lib/social/community";
import type { TitleRef } from "@/lib/social/constants";
import { TitleTake } from "./title-take";

function People({ title, people }: { title: string; people: RatedPerson[] }) {
  if (!people.length) return null;

  return (
    <div className='space-y-2'>
      <h3 className='text-sm font-medium text-muted-foreground'>{title}</h3>
      <ul className='flex flex-wrap gap-2'>
        {people.map(person => (
          <li key={person.id}>
            <Link
              href={`/@${person.username}`}
              className='flex items-center gap-2 rounded-full border border-border/60 py-1 pr-3 pl-1 text-sm hover:bg-muted/60'
            >
              <UserAvatar name={person.name} image={person.image} className='size-7' />
              <span className='max-w-32 truncate'>{person.name}</span>
              {person.rating !== null ? (
                <span className='flex items-center gap-1 text-xs tabular-nums'>
                  <Star className='size-3 fill-current text-amber-500' />
                  {person.rating}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CommunityView({ title, data }: { title: TitleRef; data: TitleCommunityData }) {
  const { t } = useTranslate();
  const format = useFormat();
  const { mine, friends, raters, similar, reviews, lists } = data;
  const empty =
    !friends.length && !raters.length && !similar.length && !reviews.length && !lists.length;

  if (!mine && empty) return null;

  return (
    <section className='mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6'>
      <h2 className='text-xl font-semibold tracking-tight'>{t("community.title")}</h2>

      {mine ? (
        <TitleTake key={`${title.mediaType}:${title.tmdbId}`} title={title} mine={mine} />
      ) : null}

      <People title={t("community.friends")} people={friends} />
      <People title={t("community.similar")} people={similar} />
      <People title={t("community.raters")} people={raters} />

      {reviews.length ? (
        <div className='space-y-3'>
          <h3 className='text-sm font-medium text-muted-foreground'>{t("community.reviews")}</h3>
          <ul className='space-y-3'>
            {reviews.map(review => (
              <li key={review.id} className='space-y-3 rounded-xl border border-border/60 p-4'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <Link href={`/@${review.author.username}`} className='flex items-center gap-2'>
                    <UserAvatar
                      name={review.author.name}
                      image={review.author.image}
                      className='size-8'
                    />
                    <span className='text-sm'>
                      <span className='block font-medium'>{review.author.name}</span>
                      <span className='block text-xs text-muted-foreground'>
                        {format.date(review.createdAt)}
                        {review.rating !== null ? ` · ${review.rating}/10` : null}
                      </span>
                    </span>
                  </Link>
                  {data.signedIn ? (
                    <RelationshipActions
                      userId={review.author.id}
                      username={review.author.username}
                      relationship={review.author.relationship}
                    />
                  ) : null}
                </div>
                <SpoilerText hidden={review.spoiler}>
                  <p className='text-sm break-words whitespace-pre-line'>{review.body}</p>
                </SpoilerText>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {lists.length ? (
        <div className='space-y-3'>
          <h3 className='text-sm font-medium text-muted-foreground'>{t("community.lists")}</h3>
          <ListCards lists={lists} showOwner />
        </div>
      ) : null}

      {empty ? <p className='text-sm text-muted-foreground'>{t("community.empty")}</p> : null}
    </section>
  );
}
