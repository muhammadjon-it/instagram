import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[600px] py-6">
      <RowsSkeleton />
    </div>
  );
}
