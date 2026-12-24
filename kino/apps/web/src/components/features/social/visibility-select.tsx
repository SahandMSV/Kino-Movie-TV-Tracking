"use client";

import { useTranslate } from "@tolgee/react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VISIBILITIES, type Visibility } from "@/lib/social/constants";
import { cn } from "@/lib/utils";

type VisibilitySelectProps = {
  value: Visibility | null;
  onChange: (value: Visibility | null) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
};

export function VisibilitySelect({
  value,
  onChange,
  disabled,
  label,
  className,
}: VisibilitySelectProps) {
  const { t } = useTranslate();
  const items = [
    { value: "default", label: t("privacy.account_default") },
    ...VISIBILITIES.map(v => ({ value: v, label: t(`privacy.visibility_${v}`) })),
  ];

  return (
    <Select
      items={items}
      value={value ?? "default"}
      disabled={disabled}
      onValueChange={next => {
        if (next !== null) onChange(next === "default" ? null : (next as Visibility));
      }}
    >
      <SelectTrigger
        className={cn("w-44", className)}
        aria-label={label ?? t("privacy.who_can_see")}
      >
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
  );
}
