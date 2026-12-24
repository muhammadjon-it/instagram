import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { LoaderCircle } from "lucide-react";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 font-semibold whitespace-nowrap transition-colors duration-150 disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white enabled:hover:bg-primary-hover",
        secondary: "bg-secondary text-ink enabled:hover:bg-line",
        outline: "border border-line text-ink hover:bg-surface",
        danger: "bg-danger text-white enabled:hover:opacity-90",
        ghost: "text-ink hover:bg-surface",
      },
      size: {
        default: "h-8 rounded-lg px-4 text-sm",
        profile: "h-11 rounded-xl px-4 text-sm",
        auth: "h-11 w-full rounded-[22px] px-5 text-base",
        icon: "size-11 rounded-full",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean; // намуди тугма барои <Link>
    pending?: boolean; // то ҷавоби сервер: дубора пахш намешавад
  };

export function Button({
  className,
  variant,
  size,
  asChild,
  pending = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild)
    return (
      <Slot.Root className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  return (
    <button
      type="button"
      className={classes}
      disabled={disabled || pending}
      aria-busy={pending}
      {...props}
    >
      {pending && (
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
