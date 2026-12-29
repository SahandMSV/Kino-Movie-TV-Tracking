"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getTvSeasonAction } from "@/lib/actions/tv-season";
import type { TvSeasonDetail } from "@/lib/tmdb/details";

export function useSeasonCache(
  tmdbId: number,
  seasonNumbers: number[],
  initial: TvSeasonDetail | null,
) {
  const [cache, setCache] = useState<Record<number, TvSeasonDetail>>(() =>
    initial ? { [initial.season_number]: initial } : {},
  );
  const [failed, setFailed] = useState<ReadonlySet<number>>(() => new Set());
  const loaded = useRef(new Map<number, TvSeasonDetail>());
  const inFlight = useRef(new Map<number, Promise<TvSeasonDetail | null>>());
  const numbers = seasonNumbers.join(",");

  const load = useCallback(
    (season: number): Promise<TvSeasonDetail | null> => {
      const ready =
        loaded.current.get(season) ?? (initial?.season_number === season ? initial : null);
      if (ready) return Promise.resolve(ready);

      const existing = inFlight.current.get(season);
      if (existing) return existing;

      setFailed(prev => {
        if (!prev.has(season)) return prev;
        const next = new Set(prev);
        next.delete(season);
        return next;
      });

      const request = getTvSeasonAction(tmdbId, season)
        .then(res => res.data ?? null)
        .catch(() => null)
        .then(data => {
          inFlight.current.delete(season);
          if (data) {
            loaded.current.set(season, data);
            setCache(prev => ({ ...prev, [season]: data }));
          } else {
            setFailed(prev => new Set(prev).add(season));
          }
          return data;
        });

      inFlight.current.set(season, request);
      return request;
    },
    [initial, tmdbId],
  );

  useEffect(() => {
    let cancelled = false;
    let timer: number;
    const queue = numbers ? numbers.split(",").map(Number) : [];

    const next = async () => {
      const season = queue.shift();
      if (cancelled || season === undefined) return;
      await load(season);
      if (!cancelled) timer = window.setTimeout(next, 400);
    };

    timer = window.setTimeout(next, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [load, numbers]);

  return { cache, failed, load };
}
