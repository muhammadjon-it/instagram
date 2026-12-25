import { Skeleton } from "@/shared/ui/skeleton";

export const RowsSkeleton = () => (
  <div data-skeleton className="flex flex-col gap-4 px-4 py-2">
    {[1, 2, 3, 4].map((row) => (
      <div key={row} className="flex items-center gap-3">
        <Skeleton className="size-9 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
    ))}
  </div>
);
