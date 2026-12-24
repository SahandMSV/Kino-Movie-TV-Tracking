"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { toast } from "sonner";

export function useProfileAction() {
  const router = useRouter();
  const { t } = useTranslate();
  const [isPending, startTransition] = useTransition();

  const run = (action: () => Promise<{ error?: unknown }>, onSuccess?: () => void) => {
    startTransition(async () => {
      const res = await action();
      if (res.error) {
        toast.error(t("social.error_failed"));
        return;
      }
      onSuccess?.();
      router.refresh();
    });
  };

  return { run, isPending };
}
