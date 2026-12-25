"use client";

import { cn } from "cn";
import { Check } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ComponentProps } from "react";

export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;
export const MenuRadioGroup = DropdownMenu.RadioGroup;
export const MenuLabel = (props: ComponentProps<typeof DropdownMenu.Label>) => (
  <DropdownMenu.Label
    className="px-3 pt-2 pb-1 text-sm text-muted"
    {...props}
  />
);
export const MenuSeparator = () => (
  <DropdownMenu.Separator className="my-1.5 h-px bg-line" />
);

const item =
  "flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm outline-none data-highlighted:bg-surface";

export function MenuContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.Content>) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        sideOffset={8}
        collisionPadding={8}
        className={cn(
          "z-50 w-60 overflow-hidden rounded-2xl border border-line bg-popover shadow-lg",
          className,
        )}
        {...props}
      >
        {/* Дар экрани паст меню дар дохили худ ҳаракат мекунад ва аз экран намебарояд. */}
        <div className="max-h-[calc(var(--radix-dropdown-menu-content-available-height)-2px)] overflow-y-auto p-1.5">
          {children}
        </div>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  );
}

export const MenuItem = ({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.Item>) => (
  <DropdownMenu.Item className={cn(item, className)} {...props} />
);

export const MenuRadioItem = ({
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioItem>) => (
  <DropdownMenu.RadioItem className={cn(item, "justify-between")} {...props}>
    {children}
    <DropdownMenu.ItemIndicator>
      <Check className="size-4" aria-hidden="true" />
    </DropdownMenu.ItemIndicator>
  </DropdownMenu.RadioItem>
);
