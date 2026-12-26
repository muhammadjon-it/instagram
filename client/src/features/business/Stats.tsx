import type { ReactNode } from "react";
import { Skeleton } from "@/shared/ui/skeleton";

// Рақамҳои панел: dl/dt/dd, то экранхон ном ва қиматро якҷоя хонад.
export const Stats = ({ children }: { children: ReactNode }) => (
  <dl className="grid grid-cols-2 gap-2 md:gap-3">{children}</dl>
);

export const Stat = ({
  label,
  hint,
  value,
  wide,
}: {
  label: string;
  hint?: string;
  value: string;
  wide?: boolean;
}) => (
  <div
    className={`flex min-w-0 flex-col rounded-xl bg-surface p-4 ${wide ? "col-span-2" : ""}`}
  >
    <dt className="text-sm text-ink/75">
      {label}
      {hint && <span className="block text-xs">{hint}</span>}
    </dt>
    <dd className="mt-auto pt-2 text-2xl font-bold break-words">{value}</dd>
  </div>
);

export const StatsSkeleton = ({ count = 8 }: { count?: number }) => (
  <div className="grid grid-cols-2 gap-2 md:gap-3" data-skeleton>
    {Array.from({ length: count }, (_, i) => (
      <Skeleton key={i} className="h-26 rounded-xl" />
    ))}
  </div>
);
