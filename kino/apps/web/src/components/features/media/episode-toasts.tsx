"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

const UNDO_MS = 10_000;

function UndoMessage({ id, label }: { id: string; label: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current?.closest<HTMLElement>("[data-sonner-toast]");
    if (!node) return;

    let remaining = UNDO_MS;
    let startedAt = 0;
    let timer: number | null = null;
    let hovered = node.matches(":hover");
    let focused = node.contains(document.activeElement);

    const update = () => {
      const paused = hovered || focused || document.hidden;
      if (paused && timer !== null) {
        window.clearTimeout(timer);
        timer = null;
        remaining -= Date.now() - startedAt;
      } else if (!paused && timer === null) {
        startedAt = Date.now();
        timer = window.setTimeout(() => toast.dismiss(id), Math.max(remaining, 0));
      }
    };

    const onEnter = () => {
      hovered = true;
      update();
    };
    const onLeave = () => {
      hovered = false;
      update();
    };
    const onFocusIn = () => {
      focused = true;
      update();
    };
    const onFocusOut = (event: FocusEvent) => {
      focused = node.contains(event.relatedTarget as Node | null);
      update();
    };

    node.addEventListener("pointerenter", onEnter);
    node.addEventListener("pointerleave", onLeave);
    node.addEventListener("focusin", onFocusIn);
    node.addEventListener("focusout", onFocusOut);
    document.addEventListener("visibilitychange", update);
    update();

    return () => {
      if (timer !== null) window.clearTimeout(timer);
      node.removeEventListener("pointerenter", onEnter);
      node.removeEventListener("pointerleave", onLeave);
      node.removeEventListener("focusin", onFocusIn);
      node.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("visibilitychange", update);
    };
  }, [id]);

  return <span ref={ref}>{label}</span>;
}

export function showUndoToast(id: string, label: string, undoLabel: string, onUndo: () => void) {
  toast.success(<UndoMessage id={id} label={label} />, {
    id,
    duration: Infinity,
    action: { label: undoLabel, onClick: onUndo },
  });
}
