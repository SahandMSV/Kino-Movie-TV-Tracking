import "server-only";

import { z } from "zod";
import { tmdbFetch } from "./client";
import { toTmdbLanguage } from "./locale";
import { getLanguage } from "@/tolgee/language";
import { TitleMeta, type TitleMetaDocument } from "@/lib/db/models/title-meta";
import type { MediaType } from "@/lib/social/constants";

const MAX_FETCHES = 80;
const CONCURRENCY = 8;
const MAX_AGE = 1000 * 60 * 60 * 24 * 30;
const DEFAULT_EPISODE_RUNTIME = 42;

const personSchema = z.object({
  id: z.number(),
  name: z.string(),
  job: z.string().optional(),
});

const metaSchema = z.object({
  runtime: z.number().nullish(),
  episode_run_time: z.array(z.number()).nullish(),
  last_episode_to_air: z.object({ runtime: z.number().nullish() }).nullish(),
  number_of_episodes: z.number().nullish(),
  genres: z.array(z.object({ id: z.number() })).default([]),
  release_date: z.string().nullish(),
  first_air_date: z.string().nullish(),
  original_language: z.string().nullish(),
  production_countries: z.array(z.object({ iso_3166_1: z.string() })).default([]),
  origin_country: z.array(z.string()).nullish(),
  created_by: z.array(personSchema).nullish(),
  credits: z
    .object({
      cast: z.array(personSchema).default([]),
      crew: z.array(personSchema).default([]),
    })
    .nullish(),
});

export type TitleKey = { tmdbId: number; mediaType: MediaType };

export function titleKey({ tmdbId, mediaType }: TitleKey) {
  return `${mediaType}:${tmdbId}`;
}

async function fetchMeta({ tmdbId, mediaType }: TitleKey): Promise<TitleMetaDocument | null> {
  const empty: TitleMetaDocument = {
    tmdbId,
    mediaType,
    runtime: 0,
    episodeCount: 0,
    genreIds: [],
    year: null,
    language: null,
    countries: [],
    actors: [],
    directors: [],
    fetchedAt: new Date(),
  };

  try {
    const data = metaSchema.parse(
      await tmdbFetch({
        path: `/${mediaType}/${tmdbId}`,
        searchParams: { language: "en-US", append_to_response: "credits" },
      }),
    );

    const date = data.release_date || data.first_air_date;
    const directors =
      mediaType === "tv"
        ? (data.created_by ?? [])
        : (data.credits?.crew ?? []).filter(p => p.job === "Director");
    const countries = data.production_countries.map(c => c.iso_3166_1);

    return {
      ...empty,
      runtime:
        mediaType === "movie"
          ? (data.runtime ?? 0)
          : data.episode_run_time?.[0] ||
            data.last_episode_to_air?.runtime ||
            DEFAULT_EPISODE_RUNTIME,
      episodeCount: data.number_of_episodes ?? 0,
      genreIds: data.genres.map(g => g.id),
      year: date ? Number(date.slice(0, 4)) : null,
      language: data.original_language ?? null,
      countries: countries.length ? countries : (data.origin_country ?? []),
      actors: (data.credits?.cast ?? []).slice(0, 10).map(({ id, name }) => ({ id, name })),
      directors: directors.map(({ id, name }) => ({ id, name })),
    };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("TMDB 404")) return empty;
    console.error("fetchMeta error:", err);
    return null;
  }
}

export async function getTitleMeta(keys: TitleKey[]) {
  const unique = new Map(keys.map(k => [titleKey(k), k]));
  const stored = unique.size
    ? await TitleMeta.find({ tmdbId: { $in: [...unique.values()].map(k => k.tmdbId) } }).lean()
    : [];

  const map = new Map<string, TitleMetaDocument>(
    stored.filter(m => unique.has(titleKey(m))).map(m => [titleKey(m), m]),
  );

  const stale = [...unique.entries()]
    .filter(([key]) => {
      const meta = map.get(key);
      return !meta || Date.now() - new Date(meta.fetchedAt).getTime() > MAX_AGE;
    })
    .map(([, value]) => value)
    .slice(0, MAX_FETCHES);

  for (let i = 0; i < stale.length; i += CONCURRENCY) {
    const fetched = await Promise.all(stale.slice(i, i + CONCURRENCY).map(fetchMeta));
    for (const meta of fetched) {
      if (!meta) continue;
      map.set(titleKey(meta), meta);
      await TitleMeta.updateOne(
        { tmdbId: meta.tmdbId, mediaType: meta.mediaType },
        { $set: meta },
        { upsert: true },
      );
    }
  }

  return { map, pending: unique.size - map.size };
}

const genreListSchema = z.object({
  genres: z.array(z.object({ id: z.number(), name: z.string() })),
});

export async function getGenreNames(): Promise<Map<number, string>> {
  const language = toTmdbLanguage(await getLanguage());
  const lists = await Promise.all(
    (["movie", "tv"] as const).map(type =>
      tmdbFetch({
        path: `/genre/${type}/list`,
        searchParams: { language },
        next: { revalidate: 60 * 60 * 24 },
      })
        .then(data => genreListSchema.parse(data).genres)
        .catch(() => []),
    ),
  );
  return new Map(lists.flat().map(g => [g.id, g.name]));
}
