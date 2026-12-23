"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { toast } from "sonner";
import type { SocialActionResult } from "@/lib/actions/social";

export function useSocialAction(onChange?: () => void) {
  const router = useRouter();
  const { t } = useTranslate();
  const [isPending, startTransition] = useTransition();

  const run = (action: () => Promise<SocialActionResult>) => {
    startTransition(async () => {
      const res = await action();
      if (res.error === "unauthorized") {
        router.push("/register");
        return;
      }
      if (res.error) toast.error(t(`social.error_${res.error}`));
      onChange?.();
      router.refresh();
    });
  };

  return { run, isPending };
}
