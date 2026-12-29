"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useTolgee, useTranslate } from "@tolgee/react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updatePreferences } from "@/lib/actions/settings";
import { GAP_MODES, type EpisodePreferences, type GapMode } from "@/lib/episodes/preferences";
import { setLanguage } from "@/tolgee/language";
import { ALL_LANGUAGES } from "@/tolgee/shared";

type InitialData = {
  name: string | null;
  username: string;
  email: string;
  bio: string | null;
  image: string | null;
  preferences: {
    language: string;
    theme: string;
    lockEnglishPosters: boolean;
    episodes: EpisodePreferences;
    trakt: {
      connected: boolean;
      username: string | null;
    };
  };
};

const LANG_LABELS: Record<string, string> = {
  en: "English",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
};

export function SettingsForm({ initial }: { initial: InitialData }) {
  const { t } = useTranslate();
  const router = useRouter();
  const tolgee = useTolgee(["language"]);
  const { setTheme } = useTheme();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(initial.name ?? "");
  const [bio, setBio] = useState(initial.bio ?? "");
  const [language, setLocalLanguage] = useState(initial.preferences.language);
  const [theme, setLocalTheme] = useState(initial.preferences.theme);
  const [lockEnglishPosters, setLockEnglishPosters] = useState(
    initial.preferences.lockEnglishPosters,
  );

  const [episodes, setEpisodes] = useState(initial.preferences.episodes);

  const gapLabels: Record<GapMode, string> = {
    ask: t("settings.gap_ask"),
    only: t("settings.gap_only"),
    all: t("settings.gap_all"),
  };

  const episodeSwitches = [
    { key: "hideSpoilers", label: t("settings.hide_spoilers") },
    { key: "showRatings", label: t("settings.show_ratings") },
    { key: "latestFirst", label: t("episodes.reverse_order") },
  ] as const;

  const save = () => {
    startTransition(async () => {
      const res = await updatePreferences({
        name: name.trim() || undefined,
        bio: bio.trim(),
        language: language as (typeof ALL_LANGUAGES)[number],
        theme: theme as "light" | "dark" | "system",
        lockEnglishPosters,
        episodes,
      });

      if (res.error) {
        toast.error(res.error);
        return;
      }

      if (language !== tolgee.getLanguage()) {
        await setLanguage(language);
        await tolgee.changeLanguage(language);
      }

      setTheme(theme);

      toast.success(t("settings.saved"));
      router.refresh();
    });
  };

  const connectTrakt = () => {
    router.push("/api/integrations/trakt/connect");
  };

  return (
    <div className='space-y-10'>
      <section className='space-y-4'>
        <div>
          <h2 className='text-lg font-medium'>{t("settings.profile")}</h2>
          <p className='text-muted-foreground text-sm'>{t("settings.profile_desc")}</p>
        </div>
        <div className='space-y-3'>
          <div className='space-y-1.5'>
            <Label htmlFor='display-name'>{t("settings.display_name")}</Label>
            <Input
              id='display-name'
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={initial.username}
              maxLength={80}
            />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='bio'>{t("settings.bio")}</Label>
            <Textarea
              id='bio'
              value={bio}
              onChange={e => setBio(e.target.value)}
              maxLength={280}
              rows={3}
            />
            <p className='text-muted-foreground text-right text-xs tabular-nums'>
              {bio.length}/280
            </p>
          </div>
          <div className='space-y-1.5'>
            <Label>{t("settings.username")}</Label>
            <Input value={`@${initial.username}`} disabled />
          </div>
          <div className='space-y-1.5'>
            <Label>{t("settings.email")}</Label>
            <Input value={initial.email} disabled />
          </div>
        </div>
      </section>

      <Separator />

      <section className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h2 className='text-lg font-medium'>{t("privacy.title")}</h2>
          <p className='text-muted-foreground text-sm'>{t("privacy.subtitle")}</p>
        </div>
        <Button
          variant='outline'
          size='sm'
          nativeButton={false}
          render={<Link href='/settings/privacy' />}
        >
          {t("privacy.manage")}
        </Button>
      </section>

      <Separator />

      <section className='space-y-4'>
        <div>
          <h2 className='text-lg font-medium'>{t("settings.appearance")}</h2>
          <p className='text-muted-foreground text-sm'>{t("settings.appearance_desc")}</p>
        </div>
        <div className='space-y-1.5'>
          <Label>{t("settings.theme")}</Label>
          <Select
            value={theme}
            onValueChange={value => {
              if (value !== null) {
                setLocalTheme(value);
              }
            }}
          >
            <SelectTrigger className='w-full sm:w-64'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='system'>{t("settings.theme_system")}</SelectItem>
              <SelectItem value='light'>{t("settings.theme_light")}</SelectItem>
              <SelectItem value='dark'>{t("settings.theme_dark")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </section>

      <Separator />

      <section className='space-y-4'>
        <div>
          <h2 className='text-lg font-medium'>{t("settings.language")}</h2>
          <p className='text-muted-foreground text-sm'>{t("settings.language_desc")}</p>
        </div>
        <div className='space-y-1.5'>
          <Label>{t("settings.ui_language")}</Label>
          <Select
            value={language}
            onValueChange={value => {
              if (value !== null) {
                setLocalLanguage(value);
              }
            }}
          >
            <SelectTrigger className='w-full sm:w-64'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ALL_LANGUAGES.map(code => (
                <SelectItem key={code} value={code}>
                  {LANG_LABELS[code]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      <Separator />

      <section className='space-y-4'>
        <div>
          <h2 className='text-lg font-medium'>{t("settings.images")}</h2>
          <p className='text-muted-foreground text-sm'>{t("settings.images_desc")}</p>
        </div>
        <div className='border-border/60 flex items-center justify-between gap-4 rounded-lg border px-4 py-3'>
          <div className='space-y-0.5'>
            <Label htmlFor='lock-english' className='text-sm font-medium'>
              {t("settings.lock_english_posters")}
            </Label>
            <p className='text-muted-foreground text-xs'>
              {t("settings.lock_english_posters_desc")}
            </p>
          </div>
          <Switch
            id='lock-english'
            checked={lockEnglishPosters}
            onCheckedChange={setLockEnglishPosters}
          />
        </div>
      </section>

      <Separator />

      <section className='space-y-4'>
        <div>
          <h2 className='text-lg font-medium'>{t("episodes.title")}</h2>
          <p className='text-muted-foreground text-sm'>{t("settings.episodes_desc")}</p>
        </div>
        {episodeSwitches.map(({ key, label }) => (
          <div
            key={key}
            className='border-border/60 flex items-center justify-between gap-4 rounded-lg border px-4 py-3'
          >
            <Label htmlFor={`episodes-${key}`} className='text-sm font-medium'>
              {label}
            </Label>
            <Switch
              id={`episodes-${key}`}
              checked={episodes[key]}
              onCheckedChange={checked => setEpisodes(prev => ({ ...prev, [key]: checked }))}
            />
          </div>
        ))}
        <div className='space-y-1.5'>
          <Label>{t("settings.gap_mode")}</Label>
          <Select
            value={episodes.gapMode}
            onValueChange={value => {
              if (value !== null) {
                setEpisodes(prev => ({ ...prev, gapMode: value as GapMode }));
              }
            }}
          >
            <SelectTrigger className='w-full sm:w-64'>
              <SelectValue>{gapLabels[episodes.gapMode]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {GAP_MODES.map(mode => (
                <SelectItem key={mode} value={mode}>
                  {gapLabels[mode]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      <Separator />

      <section className='space-y-4'>
        <div>
          <h2 className='text-lg font-medium'>{t("settings.integrations")}</h2>
          <p className='text-muted-foreground text-sm'>{t("settings.integrations_desc")}</p>
        </div>

        <div className='border-border/60 flex items-center justify-between gap-4 rounded-lg border px-4 py-3'>
          <div className='min-w-0 space-y-0.5'>
            <p className='text-sm font-medium'>Trakt</p>
            <p className='text-muted-foreground text-xs'>{t("settings.trakt_desc")}</p>
            {initial.preferences.trakt.connected && initial.preferences.trakt.username ? (
              <p className='text-muted-foreground truncate text-xs'>
                @{initial.preferences.trakt.username}
              </p>
            ) : null}
          </div>

          {initial.preferences.trakt.connected ? (
            <Button variant='secondary' size='sm' disabled>
              <Check className='size-4' />
              {t("settings.connect_trakt")}
            </Button>
          ) : (
            <Button variant='secondary' size='sm' onClick={connectTrakt}>
              {t("settings.connect_trakt")}
            </Button>
          )}
        </div>
      </section>

      <div className='pt-2'>
        <Button onClick={save} disabled={isPending}>
          {isPending ? t("common.loading") : t("common.save")}
        </Button>
      </div>
    </div>
  );
}
