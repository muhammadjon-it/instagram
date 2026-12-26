import { FeedSkeleton } from "@/features/posts/PostSkeleton";

// Дар боло ҷойи се лента.
export default function Loading() {
  return (
    <div className="pt-11">
      <FeedSkeleton />
    </div>
  );
}
