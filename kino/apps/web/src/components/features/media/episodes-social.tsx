"use client";

import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ShowWatcher } from "@/lib/social/show-watchers";
import { cn } from "@/lib/utils";

type Props = {
  people: ShowWatcher[];
  className?: string;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function EpisodesSocial({ people, className }: Props) {
  const { t } = useTranslate();
  const router = useRouter();
  if (!people.length) return null;

  const shown = people.slice(0, 5);
  const extra = people.length - shown.length;
  const label =
    people.length === 1
      ? t("episodes.social_one", { name: people[0].name })
      : t("episodes.social_many", { count: people.length });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "group flex max-w-full items-center gap-2 rounded-lg px-1 py-0.5 text-left outline-none transition-opacity focus-visible:ring-3 focus-visible:ring-ring/50",
          "animate-in fade-in duration-300",
          className,
        )}
        aria-label={label}
      >
        <div className='flex items-center pl-1'>
          {shown.map((person, i) => (
            <Avatar
              key={person.id}
              size='sm'
              className={cn("ring-2 ring-background", i > 0 && "-ml-2")}
              style={{ zIndex: shown.length - i }}
            >
              {person.image ? <AvatarImage src={person.image} alt='' /> : null}
              <AvatarFallback>{initials(person.name)}</AvatarFallback>
            </Avatar>
          ))}
          {extra > 0 ? (
            <span className='-ml-1 z-10 flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-medium tabular-nums text-muted-foreground ring-2 ring-background'>
              +{extra}
            </span>
          ) : null}
        </div>
        <span className='hidden min-w-0 truncate text-xs text-muted-foreground group-hover:text-foreground sm:inline'>
          {label}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='max-h-72 w-56 overflow-y-auto'>
        {people.map(person => (
          <DropdownMenuItem
            key={person.id}
            onClick={() => router.push(`/@${person.username}`)}
          >
            <Avatar size='sm'>
              {person.image ? <AvatarImage src={person.image} alt='' /> : null}
              <AvatarFallback>{initials(person.name)}</AvatarFallback>
            </Avatar>
            <span className='min-w-0 truncate'>{person.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
