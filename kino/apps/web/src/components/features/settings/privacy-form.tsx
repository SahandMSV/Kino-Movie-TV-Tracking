"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { UserAvatar } from "@/components/features/social/user-avatar";
import { useSocialAction } from "@/components/features/social/use-social-action";
import { setStatVisibility } from "@/lib/actions/profile";
import { updatePrivacySettings } from "@/lib/actions/privacy";
import { VisibilitySelect } from "@/components/features/social/visibility-select";
import { unblockUser, unmuteUser, type SocialActionResult } from "@/lib/actions/social";
import {
  PRIVACY_RESOURCES,
  STAT_KEYS,
  VISIBILITIES,
  type PrivacySettings,
  type StatVisibility,
  type Visibility,
} from "@/lib/social/constants";

type Account = { id: string; username: string; name: string; image: string | null };

type PrivacyFormProps = {
  settings: PrivacySettings;
  statVisibility: StatVisibility;
  muted: Account[];
  blocked: Account[];
};

function AccountList({
  title,
  empty,
  actionLabel,
  accounts,
  action,
  linkProfiles,
}: {
  title: string;
  empty: string;
  actionLabel: string;
  accounts: Account[];
  action: (id: string) => Promise<SocialActionResult>;
  linkProfiles: boolean;
}) {
  const { run, isPending } = useSocialAction();

  return (
    <section className='space-y-3'>
      <h2 className='text-lg font-medium'>{title}</h2>
      {accounts.length === 0 ? (
        <p className='text-sm text-muted-foreground'>{empty}</p>
      ) : (
        <ul className='divide-y divide-border/50'>
          {accounts.map(account => (
            <li key={account.id} className='flex items-center justify-between gap-3 py-2.5'>
              <div className='flex min-w-0 items-center gap-3'>
                <UserAvatar name={account.name} image={account.image} className='size-9' />
                <div className='min-w-0'>
                  <p className='truncate text-sm font-medium'>{account.name}</p>
                  {linkProfiles ? (
                    <Link
                      href={`/@${account.username}`}
                      className='block truncate text-xs text-muted-foreground hover:underline'
                    >
                      @{account.username}
                    </Link>
                  ) : (
                    <p className='truncate text-xs text-muted-foreground'>@{account.username}</p>
                  )}
                </div>
              </div>
              <Button
                size='sm'
                variant='outline'
                disabled={isPending}
                onClick={() => run(() => action(account.id))}
              >
                {actionLabel}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PrivacyForm({ settings, statVisibility, muted, blocked }: PrivacyFormProps) {
  const { t } = useTranslate();
  const router = useRouter();
  const [values, setValues] = useState(settings);
  const [statValues, setStatValues] = useState(statVisibility);
  const [isPending, startTransition] = useTransition();

  const update = (patch: Partial<PrivacySettings>) => {
    const previous = values;
    setValues({ ...values, ...patch });
    startTransition(async () => {
      const res = await updatePrivacySettings(patch);
      if (res.error) {
        setValues(previous);
        toast.error(t("social.error_failed"));
        return;
      }
      toast.success(t("settings.saved"));
      router.refresh();
    });
  };

  const updateStat = (key: (typeof STAT_KEYS)[number], visibility: Visibility | null) => {
    const previous = statValues;
    setStatValues({ ...statValues, [key]: visibility });
    startTransition(async () => {
      const res = await setStatVisibility({ key, visibility });
      if (res.error) {
        setStatValues(previous);
        toast.error(t("social.error_failed"));
        return;
      }
      toast.success(t("settings.saved"));
    });
  };

  const items = VISIBILITIES.map(value => ({
    value,
    label: t(`privacy.visibility_${value}`),
  }));

  const toggles = [
    { key: "isPrivate", id: "private-account" },
    { key: "searchEngineIndexing", id: "search-indexing" },
  ] as const;

  return (
    <div className='space-y-10'>
      <div className='space-y-2'>
        <Link
          href='/settings'
          className='inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground'
        >
          <ArrowLeft className='size-3.5' />
          {t("settings.title")}
        </Link>
        <h1 className='text-3xl font-semibold tracking-tight'>{t("privacy.title")}</h1>
        <p className='text-sm text-muted-foreground'>{t("privacy.subtitle")}</p>
      </div>

      <section className='space-y-3'>
        {toggles.map(({ key, id }) => (
          <div
            key={key}
            className='flex items-center justify-between gap-4 rounded-lg border border-border/60 px-4 py-3'
          >
            <div className='space-y-1'>
              <Label htmlFor={id}>{t(`privacy.${key}`)}</Label>
              <p className='text-xs text-muted-foreground'>{t(`privacy.${key}_desc`)}</p>
            </div>
            <Switch
              id={id}
              checked={values[key]}
              disabled={isPending}
              onCheckedChange={checked => update({ [key]: checked })}
            />
          </div>
        ))}
      </section>

      <Separator />

      <section className='space-y-4'>
        <div>
          <h2 className='text-lg font-medium'>{t("privacy.defaults")}</h2>
          <p className='text-sm text-muted-foreground'>{t("privacy.defaults_desc")}</p>
        </div>
        {PRIVACY_RESOURCES.map(resource => (
          <div
            key={resource}
            className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'
          >
            <div>
              <p className='text-sm font-medium'>{t(`privacy.resource_${resource}`)}</p>
              {resource === "discoverability" ? (
                <p className='text-xs text-muted-foreground'>{t("privacy.discoverability_desc")}</p>
              ) : null}
            </div>
            <Select
              items={items}
              value={values[resource]}
              disabled={isPending}
              onValueChange={value => {
                if (value !== null) update({ [resource]: value as Visibility });
              }}
            >
              <SelectTrigger
                className='w-full shrink-0 sm:w-48'
                aria-label={t(`privacy.resource_${resource}`)}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {items.map(item => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </section>

      <Separator />

      <section className='space-y-4'>
        <div>
          <h2 className='text-lg font-medium'>{t("privacy.stats_title")}</h2>
          <p className='text-sm text-muted-foreground'>{t("privacy.stats_desc")}</p>
        </div>
        {STAT_KEYS.map(key => (
          <div
            key={key}
            className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'
          >
            <p className='text-sm font-medium'>{t(`stats.${key}`)}</p>
            <VisibilitySelect
              value={statValues[key] ?? null}
              disabled={isPending}
              label={t(`stats.${key}`)}
              className='w-full shrink-0 sm:w-48'
              onChange={visibility => updateStat(key, visibility)}
            />
          </div>
        ))}
      </section>

      <Separator />

      <AccountList
        title={t("privacy.muted_accounts")}
        empty={t("privacy.muted_empty")}
        actionLabel={t("social.unmute")}
        accounts={muted}
        action={unmuteUser}
        linkProfiles
      />

      <AccountList
        title={t("privacy.blocked_accounts")}
        empty={t("privacy.blocked_empty")}
        actionLabel={t("social.unblock")}
        accounts={blocked}
        action={unblockUser}
        linkProfiles={false}
      />
    </div>
  );
}
