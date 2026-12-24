"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslate } from "@tolgee/react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { ListForm } from "@/components/features/lists/list-form";
import { Button } from "@/components/ui/button";
import { createList } from "@/lib/actions/lists";
import type { ListSummary } from "@/lib/social/constants";
import { ListCards } from "./list-cards";

export function ListsView({ lists, isSelf }: { lists: ListSummary[]; isSelf: boolean }) {
  const { t } = useTranslate();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const featured = lists.filter(list => list.featured);
  const others = lists.filter(list => !list.featured);

  return (
    <div className='space-y-6'>
      {isSelf ? (
        creating ? (
          <ListForm
            submitLabel={t("lists.create")}
            onCancel={() => setCreating(false)}
            onSubmit={async values => {
              const res = await createList(values);
              if (res.error || !res.id) {
                toast.error(t("social.error_failed"));
                return;
              }
              router.push(`/lists/${res.id}`);
            }}
          />
        ) : (
          <Button size='sm' onClick={() => setCreating(true)}>
            <Plus />
            {t("lists.new")}
          </Button>
        )
      ) : null}

      {!lists.length ? <p className='text-sm text-muted-foreground'>{t("lists.empty")}</p> : null}

      {featured.length ? (
        <section className='space-y-3'>
          <h2 className='text-lg font-semibold tracking-tight'>{t("sections.featured_lists")}</h2>
          <ListCards lists={featured} />
        </section>
      ) : null}
      {others.length ? <ListCards lists={others} /> : null}
    </div>
  );
}
