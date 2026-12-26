import { cn } from "cn";

// Ду тирчаи гирд, мисли барномаи Instagram. checked: ман инро бознашр кардаам.
export function RepostIcon({
  checked = false,
  className,
  strokeWidth = 2,
}: {
  checked?: boolean;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-6 fill-none", className)}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 13V9.500A4.5 4.5 0 0 1 8.5 5H18M15 2l3 3-3 3" />
      <path d="M20 11v3.500a4.5 4.5 0 0 1-4.5 4.500H6M9 22l-3-3 3-3" />
      {checked && <path d="m9 12 2.2 2.200L15.2 10" />}
    </svg>
  );
}
