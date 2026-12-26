import { Skeleton } from "@/shared/ui/skeleton";

export const ChatSkeleton = () => (
  <div role="status" data-skeleton className="flex h-full flex-col">
    <div className="flex h-19 shrink-0 items-center gap-3 border-b border-line px-4">
      <Skeleton className="size-11 rounded-full" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
    <div className="flex flex-1 flex-col justify-end gap-3 p-4">
      <Skeleton className="h-10 w-56 rounded-3xl" />
      <Skeleton className="h-10 w-40 self-end rounded-3xl" />
      <Skeleton className="h-10 w-64 self-end rounded-3xl" />
      <Skeleton className="h-10 w-48 rounded-3xl" />
    </div>
  </div>
);
