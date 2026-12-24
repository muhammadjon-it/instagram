import { cn } from "cn";

// Доира бо ҳарфи аввал. Акси профилро 003 илова мекунад.
export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-line font-semibold text-ink uppercase",
        className,
      )}
    >
      {[...name][0]}
    </span>
  );
}
