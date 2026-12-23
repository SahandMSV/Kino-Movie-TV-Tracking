"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslate } from "@tolgee/react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getEntryVisibility, setEntryVisibility } from "@/lib/actions/privacy";
import { VISIBILITIES, type Visibility } from "@/lib/social/constants";

type EntryVisibilityControlProps = {
  tmdbId: number;
  mediaType: "movie" | "tv";
};

type State = Awaited<ReturnType<typeof getEntryVisibility>> | undefined;

export function EntryVisibilityControl({ tmdbId, mediaType }: EntryVisibilityControlProps) {
  const { t } = useTranslate();
  const [state, setState] = useState<State>(undefined);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    getEntryVisibility({ tmdbId, mediaType }).then(result => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, [tmdbId, mediaType]);

  if (!state) return null;

  const items = [
    {
      value: "default",
      label: t("privacy.use_default", {
        visibility: t(`privacy.visibility_${state.accountDefault}`),
      }),
    },
    ...VISIBILITIES.map(value => ({ value, label: t(`privacy.visibility_${value}`) })),
  ];

  const change = (value: string) => {
    const visibility = value === "default" ? null : (value as Visibility);
    const previous = state;
    setState({ ...state, visibility });
    startTransition(async () => {
      const res = await setEntryVisibility({ tmdbId, mediaType, visibility });
      if (res.error) {
        setState(previous);
        toast.error(t("social.error_failed"));
        return;
      }
      toast.success(t("settings.saved"));
    });
  };

  return (
    <div className='space-y-1.5'>
      <p className='text-muted-foreground px-1 text-[11px] font-medium tracking-wider uppercase'>
        {t("privacy.who_can_see")}
      </p>
      <Select
        items={items}
        value={state.visibility ?? "default"}
        disabled={isPending}
        onValueChange={value => {
          if (value !== null) change(value);
        }}
      >
        <SelectTrigger className='w-full' aria-label={t("privacy.who_can_see")}>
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
  );
}
