import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[600px] pt-14">
      <RowsSkeleton />
    </div>
  );
}
