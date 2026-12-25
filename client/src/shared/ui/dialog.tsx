"use client";

import { cn } from "cn";
import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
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
          "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-[28px] bg-popover md:inset-auto md:top-1/2 md:left-1/2 md:w-[min(680px,calc(100vw-48px))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[28px]",
          className,
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-center border-b border-line px-14">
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
        {/* Скролбар дар дохил аст, пас аз кунҷҳои гирд берун намебарояд. */}
        <div className="min-h-0 overflow-y-auto">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export const DialogTitle = DialogPrimitive.Title;

// Равзана бе сарлавҳаи тайёр: ✕ дар кунҷи рости экран, берун аз равзана (пост, Create).
// Марказ бе transform аст, вагарна тугмаҳои fixed ба худи равзана мечаспанд.
export function DialogFrame({
  className,
  children,
  ...props
}: Pick<
  ComponentProps<typeof DialogPrimitive.Content>,
  "className" | "children" | "onKeyDown" | "onPointerDownOutside"
>) {
  const t = useT();
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/65" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        onCloseAutoFocus={returnFocus}
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 overflow-hidden rounded-t-3xl bg-popover outline-none md:inset-0 md:m-auto md:h-fit md:rounded-3xl",
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close asChild>
          <Button
            variant="ghost"
            size="icon"
            className="fixed top-2 right-2 text-white hover:bg-white/15 md:right-4"
            aria-label={t.common.close}
          >
            <X aria-hidden="true" />
          </Button>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

// Қуттии холӣ дар марказ, ҳам дар телефон: сарлавҳа танҳо барои экранхон (менюи «•••»).
export const DialogBox = ({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/65" />
    <DialogPrimitive.Content
      aria-describedby={undefined}
      onCloseAutoFocus={returnFocus}
      className={cn(
        "fixed inset-0 z-50 m-auto h-fit overflow-hidden rounded-3xl bg-popover outline-none",
        className,
      )}
    >
      <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
      {children}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
);
