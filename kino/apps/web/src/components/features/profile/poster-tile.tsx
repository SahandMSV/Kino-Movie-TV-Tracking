import Link from "next/link";
import { MediaImage } from "@/components/common/media-image";
import type { TitleRef } from "@/lib/social/constants";
import { posterUrl } from "@/lib/tmdb/config";

type PosterTileProps = {
  item: TitleRef;
  caption?: string | null;
  children?: React.ReactNode;
};

export function PosterTile({ item, caption, children }: PosterTileProps) {
  return (
    <div className='min-w-0 space-y-1.5'>
      <Link href={`/${item.mediaType}/${item.tmdbId}`} className='group block space-y-1.5'>
        <div className='relative aspect-2/3 overflow-hidden rounded-lg border border-border/50 bg-muted'>
          <MediaImage
            src={posterUrl(item.posterPath, "w185")}
            alt={item.title}
            variant='poster'
            imgClassName='transition-transform duration-300 group-hover:scale-105'
          />
        </div>
        <p className='truncate text-sm font-medium'>{item.title}</p>
      </Link>
      {caption ? <p className='truncate text-xs text-muted-foreground'>{caption}</p> : null}
      {children}
    </div>
  );
}

export const POSTER_GRID = "grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6";
