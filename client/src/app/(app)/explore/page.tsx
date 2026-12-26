import { Suspense } from "react";
import { ExploreSkeleton } from "@/features/explore/ExploreGrid";
import { SearchPage } from "@/features/search/SearchPage";

export default function ExplorePage() {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <SearchPage />
    </Suspense>
  );
}
