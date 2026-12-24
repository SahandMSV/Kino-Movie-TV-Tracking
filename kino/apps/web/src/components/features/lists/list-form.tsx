"use client";

import { useState, useTransition } from "react";
import { useTranslate } from "@tolgee/react";
import { VisibilitySelect } from "@/components/features/social/visibility-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { Visibility } from "@/lib/social/constants";

export type ListValues = {
  name: string;
  description: string;
  visibility: Visibility | null;
  featured: boolean;
};

type ListFormProps = {
  initial?: ListValues;
  submitLabel: string;
  onSubmit: (values: ListValues) => Promise<void>;
  onCancel: () => void;
};

export function ListForm({ initial, submitLabel, onSubmit, onCancel }: ListFormProps) {
  const { t } = useTranslate();
  const [values, setValues] = useState<ListValues>(
    initial ?? { name: "", description: "", visibility: null, featured: false },
  );
  const [isPending, startTransition] = useTransition();

  return (
    <form
      className='space-y-3 rounded-xl border border-border/60 p-4'
      onSubmit={e => {
        e.preventDefault();
        startTransition(() => onSubmit(values));
      }}
    >
      <Input
        value={values.name}
        onChange={e => setValues({ ...values, name: e.target.value })}
        placeholder={t("lists.name")}
        aria-label={t("lists.name")}
        maxLength={80}
        required
      />
      <Textarea
        value={values.description}
        onChange={e => setValues({ ...values, description: e.target.value })}
        placeholder={t("lists.description")}
        aria-label={t("lists.description")}
        maxLength={500}
        rows={2}
      />
      <div className='flex flex-wrap items-center gap-4'>
        <VisibilitySelect
          value={values.visibility}
          onChange={visibility => setValues({ ...values, visibility })}
        />
        <div className='flex items-center gap-2'>
          <Switch
            id='list-featured'
            checked={values.featured}
            onCheckedChange={featured => setValues({ ...values, featured })}
          />
          <Label htmlFor='list-featured'>{t("lists.featured")}</Label>
        </div>
      </div>
      <div className='flex gap-2'>
        <Button type='submit' size='sm' disabled={isPending || !values.name.trim()}>
          {submitLabel}
        </Button>
        <Button type='button' size='sm' variant='ghost' onClick={onCancel}>
          {t("lists.cancel")}
        </Button>
      </div>
    </form>
  );
}
