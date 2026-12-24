"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslate } from "@tolgee/react";
import { MediaImage } from "@/components/common/media-image";
import { Input } from "@/components/ui/input";
import { searchAction } from "@/lib/actions/search";
import type { TitleRef } from "@/lib/social/constants";
import { posterUrl } from "@/lib/tmdb/config";

type TitlePickerProps = {
  onPick: (item: TitleRef) => void;
  placeholder: string;
  disabled?: boolean;
};

export function TitlePicker({ onPick, placeholder, disabled }: TitlePickerProps) {
  const { t } = useTranslate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TitleRef[]>([]);
  const requestRef = useRef(0);

  useEffect(() => {
    const request = ++requestRef.current;
    const term = query.trim();
    if (!term) return;

    const handle = setTimeout(async () => {
      const formData = new FormData();
      formData.set("query", term);
      const res = await searchAction(formData);
      if (request !== requestRef.current) return;

      setResults(
        (res.data?.results ?? [])
          .flatMap(item =>
            item.media_type === "person"
              ? []
              : [
                  {
                    tmdbId: item.id,
                    mediaType: item.media_type,
                    title: item.media_type === "movie" ? item.title : item.name,
                    posterPath: item.poster_path,
                  },
                ],
          )
          .slice(0, 8),
      );
    }, 280);

    return () => clearTimeout(handle);
  }, [query]);

  return (
    <div className='space-y-2'>
      <Input
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={100}
        disabled={disabled}
      />
      {query.trim() && results.length > 0 ? (
        <ul className='max-h-64 overflow-y-auto rounded-lg border border-border/60'>
          {results.map(item => (
            <li key={`${item.mediaType}:${item.tmdbId}`}>
              <button
                type='button'
                disabled={disabled}
                className='flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted/60'
                onClick={() => {
                  setQuery("");
                  setResults([]);
                  onPick(item);
                }}
              >
                <span className='h-12 w-8 shrink-0 overflow-hidden rounded'>
                  <MediaImage src={posterUrl(item.posterPath, "w92")} alt='' />
                </span>
                <span className='min-w-0 flex-1 truncate'>{item.title}</span>
                <span className='text-xs text-muted-foreground'>
                  {t(`sections.type_${item.mediaType}`)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
