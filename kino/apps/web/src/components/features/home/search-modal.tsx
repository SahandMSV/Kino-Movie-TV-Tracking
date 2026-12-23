"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Users, X } from "lucide-react";
import { useTranslate } from "@tolgee/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchAction } from "@/lib/actions/search";
import { posterUrl } from "@/lib/tmdb/config";
import { MediaImage } from "@/components/common/media-image";
import type { TmdbMultiSearchResult } from "@/lib/tmdb/schemas";

type SearchModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SearchModal({ open, onOpenChange }: SearchModalProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbMultiSearchResult[]>([]);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { t } = useTranslate();

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    if (!query.trim()) {
      return;
    }

    const handle = setTimeout(() => {
      startTransition(async () => {
        const formData = new FormData();
        formData.set("query", query.trim());
        formData.set("page", "1");
        const res = await searchAction(formData);
        if (res.success && res.data) {
          setResults(res.data.results.slice(0, 12));
        } else {
          setResults([]);
        }
      });
    }, 280);

    return () => clearTimeout(handle);
  }, [query]);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setQuery("");
      setResults([]);
    }
    onOpenChange(next);
  };

  const handleSelect = (item: TmdbMultiSearchResult) => {
    handleOpenChange(false);
    if (item.media_type === "movie") router.push(`/movie/${item.id}`);
    else if (item.media_type === "tv") router.push(`/tv/${item.id}`);
    else if (item.media_type === "person") router.push(`/person/${item.id}`);
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className='bg-background/60 fixed inset-0 z-50 backdrop-blur-sm'
            onClick={() => handleOpenChange(false)}
          />

          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className='fixed top-[12%] left-1/2 z-50 w-full max-w-lg -translate-x-1/2 px-4'
          >
            <div className='border-border/60 bg-card overflow-hidden rounded-xl border shadow-2xl'>
              <div className='border-border/50 flex items-center gap-2 border-b px-3 py-2'>
                <Search className='text-muted-foreground size-4 shrink-0' />
                <Input
                  ref={inputRef}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder='Search movies, shows, people…'
                  className='border-0 bg-transparent shadow-none focus-visible:ring-0'
                />
                <Button
                  variant='ghost'
                  size='icon-sm'
                  onClick={() => handleOpenChange(false)}
                  aria-label='Close search'
                >
                  <X className='size-4' />
                </Button>
              </div>

              {query.trim() ? (
                <button
                  type='button'
                  className='border-border/50 hover:bg-muted/60 flex w-full items-center gap-3 border-b px-3 py-2.5 text-left text-sm transition-colors'
                  onClick={() => {
                    const term = encodeURIComponent(query.trim());
                    handleOpenChange(false);
                    router.push(`/friends?tab=find&q=${term}`);
                  }}
                >
                  <Users className='text-muted-foreground size-4 shrink-0' />
                  <span className='truncate'>
                    {t("social.search_members_for", { query: query.trim() })}
                  </span>
                </button>
              ) : null}

              <div className='max-h-[60vh] overflow-y-auto'>
                {isPending && query.trim() && (
                  <p className='text-muted-foreground px-4 py-6 text-center text-sm'>Searching…</p>
                )}

                {!isPending && query.trim() && results.length === 0 && (
                  <p className='text-muted-foreground px-4 py-6 text-center text-sm'>
                    No results for “{query}”
                  </p>
                )}

                {query.trim() && results.length > 0 && (
                  <ul className='py-1'>
                    {results.map(item => {
                      const title =
                        item.media_type === "movie"
                          ? item.title
                          : item.media_type === "tv"
                            ? item.name
                            : item.name;

                      const subtitle =
                        item.media_type === "movie"
                          ? item.release_date?.slice(0, 4)
                          : item.media_type === "tv"
                            ? item.first_air_date?.slice(0, 4)
                            : item.known_for_department;

                      const image =
                        item.media_type === "person" ? item.profile_path : item.poster_path;

                      return (
                        <li key={`${item.media_type}-${item.id}`}>
                          <button
                            type='button'
                            className='hover:bg-muted/60 flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors'
                            onClick={() => handleSelect(item)}
                          >
                            <div className='bg-muted relative size-10 shrink-0 overflow-hidden rounded-md'>
                              <MediaImage
                                src={posterUrl(image, "w92")}
                                alt=''
                                variant={item.media_type === "person" ? "profile" : "thumb"}
                              />
                            </div>
                            <div className='min-w-0 flex-1'>
                              <p className='truncate text-sm font-medium'>{title}</p>
                              <p className='text-muted-foreground truncate text-xs'>
                                <span className='capitalize'>{item.media_type}</span>
                                {subtitle ? ` · ${subtitle}` : null}
                              </p>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {!query.trim() && (
                  <p className='text-muted-foreground px-4 py-8 text-center text-sm'>
                    Type to search movies, TV shows & people
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
