"use client";

import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";

type Props = {
  title: string;
  description: ReactNode;
  children: ReactNode;
  onClose: () => void;
};

export function EpisodeDialog({ title, description, children, onClose }: Props) {
  return (
    <Dialog.Root
      open
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className='fixed inset-0 z-50 bg-black/40' />
        <Dialog.Popup className='fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-lg'>
          <Dialog.Title className='text-sm font-semibold'>{title}</Dialog.Title>
          <Dialog.Description
            render={<div />}
            className='mt-2 space-y-1 text-sm text-muted-foreground'
          >
            {description}
          </Dialog.Description>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
