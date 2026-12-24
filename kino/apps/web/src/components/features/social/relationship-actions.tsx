"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { Ban, Bell, BellOff, MoreHorizontal, UserMinus, UserRound } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  acceptFollowRequest,
  blockUser,
  declineFollowRequest,
  followUser,
  muteUser,
  removeFollower,
  unfollowUser,
  unmuteUser,
} from "@/lib/actions/social";
import type { Relationship } from "@/lib/social/constants";
import { cn } from "@/lib/utils";
import { useSocialAction } from "./use-social-action";

type RelationshipActionsProps = {
  userId: string;
  username: string;
  relationship: Relationship;
  onChange?: () => void;
  showProfileLink?: boolean;
};

export function RelationshipActions({
  userId,
  username,
  relationship,
  onChange,
  showProfileLink = true,
}: RelationshipActionsProps) {
  const router = useRouter();
  const { t } = useTranslate();
  const { run, isPending } = useSocialAction(onChange);
  const { following, followsYou, requestedYou, muted, isSelf } = relationship;

  if (isSelf) return null;

  const status =
    following === "requested"
      ? t("social.requested")
      : following === "active"
        ? followsYou
          ? t("social.friends")
          : t("social.following")
        : null;

  const label =
    following === "requested"
      ? t("social.cancel_request")
      : following === "active"
        ? t("social.unfollow")
        : followsYou
          ? t("social.follow_back")
          : t("social.follow");

  const block = () => {
    if (window.confirm(t("social.block_confirm", { username }))) {
      run(async () => {
        const res = await blockUser(userId);
        if (!res.error && !showProfileLink) router.push("/settings/privacy");
        return res;
      });
    }
  };

  return (
    <div className='flex flex-wrap items-center justify-end gap-2'>
      {requestedYou ? (
        <>
          <Button
            size='sm'
            disabled={isPending}
            onClick={() => run(() => acceptFollowRequest(userId))}
          >
            {t("social.accept")}
          </Button>
          <Button
            size='sm'
            variant='ghost'
            disabled={isPending}
            onClick={() => run(() => declineFollowRequest(userId))}
          >
            {t("social.decline")}
          </Button>
        </>
      ) : null}

      {status ? <span className='text-xs text-muted-foreground'>{status}</span> : null}

      <Button
        size='sm'
        variant={following === "none" ? "default" : "outline"}
        disabled={isPending}
        onClick={() =>
          run(() => (following === "none" ? followUser(userId) : unfollowUser(userId)))
        }
      >
        {label}
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }))}
          aria-label={t("social.more")}
        >
          <MoreHorizontal className='size-4' />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-52'>
          {showProfileLink ? (
            <DropdownMenuItem render={<Link href={`/@${username}`} />}>
              <UserRound />
              {t("social.view_profile")}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            onClick={() => run(() => (muted ? unmuteUser(userId) : muteUser(userId)))}
          >
            {muted ? <Bell /> : <BellOff />}
            {muted ? t("social.unmute") : t("social.mute")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {followsYou ? (
            <DropdownMenuItem onClick={() => run(() => removeFollower(userId))}>
              <UserMinus />
              {t("social.remove_follower")}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem variant='destructive' onClick={block}>
            <Ban />
            {t("social.block")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
