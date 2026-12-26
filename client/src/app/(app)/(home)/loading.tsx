import { FeedSkeleton } from "@/features/posts/PostSkeleton";

export default function Loading() {
  return (
    <div className="md:pt-3">
      <FeedSkeleton />
    </div>
  );
}
