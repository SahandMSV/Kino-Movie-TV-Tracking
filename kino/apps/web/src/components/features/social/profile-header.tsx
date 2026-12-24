"use client";

import Link from "next/link";
import { useTranslate } from "@tolgee/react";
import { Copy, Lock, Scale, Settings, Share2, Shield } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Profile } from "@/lib/social/profile";
import { RelationshipActions } from "./relationship-actions";
import { UserAvatar } from "./user-avatar";

export function ProfileHeader({ profile }: { profile: Profile }) {
  const { t } = useTranslate();
  const { relationship, counts, username } = profile;

  const profileUrl = () => `${window.location.origin}/@${username}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(profileUrl());
      toast.success(t("social.link_copied"));
    } catch {
      toast.error(t("social.link_copy_failed"));
    }
  };

  const share = async () => {
    if (!navigator.share) {
      await copyLink();
      return;
    }
    try {
      await navigator.share({ title: `${profile.name} (@${username})`, url: profileUrl() });
    } catch {
      return;
    }
  };

  const stats = (["friends", "following", "followers"] as const).map(key => ({
    key,
    value: counts[key],
    label: t(`social.tab_${key}`),
  }));

  return (
    <div className='space-y-6'>
      <div className='flex flex-col gap-5 sm:flex-row sm:items-start'>
        <UserAvatar name={profile.name} image={profile.image} className='size-24' />

        <div className='min-w-0 flex-1 space-y-3'>
          <div>
            <h1 className='flex items-center gap-2 text-2xl font-semibold tracking-tight'>
              <span className='truncate'>{profile.name}</span>
              {profile.isPrivate ? (
                <Lock
                  className='size-4 shrink-0 text-muted-foreground'
                  aria-label={t("social.private_account")}
                />
              ) : null}
            </h1>
            <p className='text-sm text-muted-foreground'>
              @{username}
              {relationship.followsYou ? ` · ${t("social.follows_you")}` : null}
            </p>
          </div>

          {profile.bio ? (
            <p className='text-sm leading-relaxed break-words whitespace-pre-line'>{profile.bio}</p>
          ) : null}

          <div className='flex flex-wrap gap-x-5 gap-y-1 text-sm'>
            {stats.map(stat =>
              profile.signedIn && profile.connectionsVisible ? (
                <Link key={stat.key} href={`/@${username}/${stat.key}`} className='hover:underline'>
                  <span className='font-semibold tabular-nums'>{stat.value}</span>{" "}
                  <span className='text-muted-foreground'>{stat.label}</span>
                </Link>
              ) : (
                <span key={stat.key}>
                  <span className='font-semibold tabular-nums'>{stat.value}</span>{" "}
                  <span className='text-muted-foreground'>{stat.label}</span>
                </span>
              ),
            )}
          </div>

          {profile.mutualCount > 0 ? (
            <Link
              href={`/@${username}/mutual`}
              className='inline-block text-xs text-muted-foreground hover:underline'
            >
              {t("social.mutual_count", { count: profile.mutualCount })}
            </Link>
          ) : null}
        </div>

        <div className='flex flex-wrap items-center gap-2 sm:justify-end'>
          <Button
            variant='outline'
            size='icon-sm'
            onClick={copyLink}
            aria-label={t("social.copy_link")}
          >
            <Copy />
          </Button>
          <Button variant='outline' size='icon-sm' onClick={share} aria-label={t("social.share")}>
            <Share2 />
          </Button>
          {relationship.isSelf ? (
            <>
              <Button
                variant='outline'
                size='sm'
                nativeButton={false}
                render={<Link href='/settings' />}
              >
                <Settings />
                {t("social.edit_profile")}
              </Button>
              <Button
                variant='outline'
                size='sm'
                nativeButton={false}
                render={<Link href='/settings/privacy' />}
              >
                <Shield />
                {t("privacy.title")}
              </Button>
            </>
          ) : (
            <>
              {profile.signedIn && profile.connectionsVisible ? (
                <Button
                  variant='outline'
                  size='sm'
                  nativeButton={false}
                  render={<Link href={`/@${username}/compare`} />}
                >
                  <Scale />
                  {t("compare.button")}
                </Button>
              ) : null}
              <RelationshipActions
                userId={profile.id}
                username={username}
                relationship={relationship}
                showProfileLink={false}
              />
            </>
          )}
        </div>
      </div>

      {profile.isPrivate && !profile.connectionsVisible ? (
        <div className='rounded-xl border border-border/60 px-6 py-10 text-center'>
          <Lock className='mx-auto size-5 text-muted-foreground' />
          <p className='mt-3 text-sm font-medium'>{t("social.private_account")}</p>
          <p className='mt-1 text-sm text-muted-foreground'>{t("social.private_hint")}</p>
        </div>
      ) : null}
    </div>
  );
}
