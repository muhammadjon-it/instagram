import { Skeleton } from "@/shared/ui/skeleton";

// То санҷиши сессия. Ҷойҳо мисли AppShell, то саҳифа наҷаҳад.
export function AppSkeleton() {
  return (
    <div
      aria-busy="true"
      className="mx-auto flex max-w-[680px] flex-col gap-4 px-4 pt-20 md:pt-9"
    >
      <div className="flex items-center gap-3">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
}
