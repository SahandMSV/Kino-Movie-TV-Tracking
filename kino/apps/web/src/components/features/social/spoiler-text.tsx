"use client";

import { useState } from "react";
import { useTranslate } from "@tolgee/react";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

type SpoilerTextProps = {
  hidden: boolean;
  children: React.ReactNode;
};

export function SpoilerText({ hidden, children }: SpoilerTextProps) {
  const { t } = useTranslate();
  const [revealed, setRevealed] = useState(false);

  if (!hidden || revealed) return children;

  return (
    <div className='flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2'>
      <span className='text-xs text-muted-foreground'>{t("spoilers.warning")}</span>
      <Button type='button' size='xs' variant='ghost' onClick={() => setRevealed(true)}>
        <Eye />
        {t("spoilers.reveal")}
      </Button>
    </div>
  );
}
