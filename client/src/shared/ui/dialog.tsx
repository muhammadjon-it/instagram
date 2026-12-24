"use client";

import { cn } from "cn";
import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "./button";
import { returnFocus } from "./returnFocus";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

// Дар компютер равзана дар марказ, дар телефон варақа аз поён. Esc ва фокусро Radix идора мекунад.
export function DialogContent({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/65" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        onCloseAutoFocus={returnFocus}
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-[28px] bg-popover md:inset-auto md:top-1/2 md:left-1/2 md:w-[min(680px,calc(100vw-48px))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[28px]",
          className,
        )}
      >
        <div className="flex h-14 items-center justify-center border-b border-line px-14">
          <DialogPrimitive.Title className="truncate font-semibold">
            {title}
          </DialogPrimitive.Title>
          <DialogPrimitive.Close asChild>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2"
              aria-label={t.common.close}
            >
              <X aria-hidden="true" />
            </Button>
          </DialogPrimitive.Close>
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
