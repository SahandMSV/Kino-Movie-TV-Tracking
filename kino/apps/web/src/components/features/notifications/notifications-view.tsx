"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";
import { UserAvatar } from "@/components/features/social/user-avatar";
import { markNotificationsRead } from "@/lib/actions/notifications";
import { cn } from "@/lib/utils";

type NotificationItem = {
  id: string;
  type: string;
  targetType: string | null;
  targetId: string | null;
  commentId: string | null;
  read: boolean;
  at: string;
  actor: {
    id: string;
    username: string;
    name: string;
    image: string | null;
  } | null;
};

type Props = {
  items: NotificationItem[];
  unread: number;
};

function description(type: string, t: (key: string) => string) {
  switch (type) {
    case "follow":
      return t("notifications.follow");
    case "follow_request":
      return t("notifications.follow_request");
    case "follow_accepted":
      return t("notifications.follow_accepted");
    case "like_review":
      return t("notifications.like_review");
    case "like_list":
      return t("notifications.like_list");
    case "comment_review":
      return t("notifications.comment_review");
    case "comment_list":
      return t("notifications.comment_list");
    case "reply":
      return t("notifications.reply");
    default:
      return type;
  }
}

function hrefFor(item: NotificationItem) {
  if (!item.actor) return "#";
  if (item.type.startsWith("follow")) return `/@${item.actor.username}`;
  if (item.targetType === "list" && item.targetId) return `/lists/${item.targetId}`;
  return `/@${item.actor.username}`;
}

export function NotificationsView({ items, unread }: Props) {
  const { t } = useTranslate();
  const router = useRouter();
  const [pending, start] = useTransition();

  const markAll = () => {
    start(async () => {
      const res = await markNotificationsRead();
      if (res.error) toast.error(t("social.error_failed"));
      else router.refresh();
    });
  };

  return (
    <div className='space-y-6'>
      <div className='flex items-center justify-between gap-4'>
        <div>
          <h1 className='text-3xl font-semibold tracking-tight'>{t("notifications.title")}</h1>
          <p className='mt-1 text-sm text-muted-foreground'>{t("notifications.subtitle")}</p>
        </div>
        {unread > 0 ? (
          <button
            type='button'
            disabled={pending}
            onClick={markAll}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            {t("notifications.mark_all")}
          </button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p className='text-sm text-muted-foreground'>{t("notifications.empty")}</p>
      ) : (
        <ul className='divide-y divide-border/60 rounded-xl border border-border/60'>
          {items.map(item => (
            <li key={item.id}>
              <Link
                href={hrefFor(item)}
                className={cn(
                  "flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/40",
                  !item.read && "bg-muted/20",
                )}
              >
                {item.actor ? (
                  <UserAvatar
                    name={item.actor.name}
                    image={item.actor.image}
                    className='size-9 shrink-0'
                  />
                ) : (
                  <div className='size-9 shrink-0 rounded-full bg-muted' />
                )}
                <div className='min-w-0 flex-1'>
                  <p className='text-sm'>
                    {item.actor ? (
                      <span className='font-medium'>{item.actor.name}</span>
                    ) : null}{" "}
                    {description(item.type, t)}
                  </p>
                  <p className='mt-0.5 text-xs text-muted-foreground'>
                    {new Date(item.at).toLocaleString()}
                  </p>
                </div>
                {!item.read ? (
                  <span className='mt-1.5 size-2 shrink-0 rounded-full bg-primary' />
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
