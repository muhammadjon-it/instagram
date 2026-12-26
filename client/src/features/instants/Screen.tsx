"use client";

import { cn } from "cn";
import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { returnFocus } from "@/shared/ui/returnFocus";

// Экрани Instants ҳамеша торик аст. Дар телефон пурра, дар компютер 390×844 дар марказ.
export function Screen({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/80" />
        <DialogPrimitive.Content
          data-theme="dark"
          aria-describedby={undefined}
          onCloseAutoFocus={returnFocus}
          className="fixed inset-0 z-50 m-auto flex flex-col overflow-hidden bg-black text-sm text-white transition-[opacity,scale] duration-200 outline-none motion-reduce:transition-none md:h-[min(844px,100dvh)] md:w-[390px] md:rounded-[40px] starting:scale-95 starting:opacity-0"
        >
          <DialogPrimitive.Title className="sr-only">
            {title}
          </DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

// Чоркунҷаи гирди Instagram. Браузере, ки corner-shape-ро намедонад, кунҷи оддии гирд мекашад.
export const SQUIRCLE =
  "overflow-hidden rounded-[22%] supports-[corner-shape:squircle]:rounded-[48%] supports-[corner-shape:squircle]:[corner-shape:squircle]";
export const PHOTO = `relative aspect-square w-full max-w-[52dvh] bg-[#1a1f26] ${SQUIRCLE}`;

// Номи экран барои экранхон аллакай дар Screen ҳаст.
export const ScreenHeader = ({
  title,
  children,
  end,
}: {
  title?: ReactNode;
  children: ReactNode;
  end?: ReactNode;
}) => (
  <header className="relative flex h-17 shrink-0 items-center justify-between gap-2 px-3">
    {children}
    {title && (
      <span
        aria-hidden="true"
        className="min-w-0 flex-1 truncate text-center text-base font-semibold"
      >
        {title}
      </span>
    )}
    <span className="flex min-w-11 items-center justify-end gap-1">{end}</span>
  </header>
);

export const IconButton = ({
  className,
  ...props
}: ComponentProps<typeof Button>) => (
  <Button
    variant="ghost"
    size="icon"
    className={cn("text-white hover:bg-white/15", className)}
    {...props}
  />
);
export function CloseButton({ className }: { className?: string }) {
  const t = useT();
  return (
    <DialogPrimitive.Close asChild>
      <IconButton aria-label={t.common.close} className={className}>
        <X className="size-6" aria-hidden="true" />
      </IconButton>
    </DialogPrimitive.Close>
  );
}
