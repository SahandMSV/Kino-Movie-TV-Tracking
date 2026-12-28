"use client";

import { useSyncExternalStore } from "react";
import { useTolgee, useTranslate } from "@tolgee/react";

const subscribe = () => () => {};
const clientTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverTimeZone = () => "UTC";

export function useFormat() {
  const timeZone = useSyncExternalStore(subscribe, clientTimeZone, serverTimeZone);
  const language = useTolgee(["language"]).getLanguage() ?? "en";
  const { t } = useTranslate();

  return {
    language,
    date: (iso: string) =>
      new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone }).format(new Date(iso)),
    dateTime: (iso: string) =>
      new Intl.DateTimeFormat(language, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone,
      }).format(new Date(iso)),
    day: (key: string) =>
      new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" }).format(
        new Date(key),
      ),
    dayKey: (iso: string) =>
      new Intl.DateTimeFormat("en-CA", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone,
      }).format(new Date(iso)),
    month: (value: string) =>
      new Intl.DateTimeFormat(language, { month: "short", timeZone: "UTC" }).format(
        new Date(`${value}-01T00:00:00Z`),
      ),
    episode: (season: number | null, episode: number | null) =>
      season === null || episode === null ? null : t("sections.episode_code", { season, episode }),
    duration: (minutes: number) =>
      t("stats.duration", {
        days: Math.floor(minutes / 1440),
        hours: Math.floor((minutes % 1440) / 60),
        minutes: minutes % 60,
      }),
    regionName: (code: string, type: "language" | "region") => {
      try {
        return new Intl.DisplayNames([language], { type }).of(code) ?? code;
      } catch {
        return code;
      }
    },
  };
}
