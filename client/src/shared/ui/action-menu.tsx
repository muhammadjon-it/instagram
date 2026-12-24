"use client";

import { cn } from "cn";
import type { ComponentProps, KeyboardEvent, ReactNode } from "react";
import { Dialog, DialogClose, DialogBox, DialogTrigger } from "./dialog";

// «•••» мисли Instagram: равзана дар марказ, 560px, ҳар сатр 48px. Номҳо мисли menu.tsx, то иваз кардан осон бошад.
export const Menu = Dialog;
export const MenuTrigger = DialogTrigger;

// Тирчаҳо мисли менюи оддӣ аз сатр ба сатр мегузаранд.
function onKeyDown(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]"),
  ];
  const index = items.indexOf(document.activeElement as HTMLElement);
  items.at((index + step) % items.length)?.focus();
}

export const MenuContent = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <DialogBox title={label} className="w-[min(560px,calc(100vw-32px))]">
    <div
      role="menu"
      aria-label={label}
      className="flex max-h-[80dvh] flex-col divide-y divide-line overflow-y-auto"
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  </DialogBox>
);

export const MenuItem = ({
  className,
  onSelect,
  ...props
}: Omit<ComponentProps<"button">, "onSelect"> & { onSelect?: () => void }) => (
  <DialogClose asChild>
    <button
      type="button"
      role="menuitem"
      className={cn(
        "min-h-12 shrink-0 px-4 py-2 text-center text-sm transition-colors duration-150 outline-none hover:bg-surface focus-visible:bg-surface disabled:opacity-50",
        className,
      )}
      onClick={() => onSelect?.()}
      {...props}
    />
  </DialogClose>
);
