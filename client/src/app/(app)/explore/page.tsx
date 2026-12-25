import { Suspense } from "react";
import { SearchPage } from "@/features/search/SearchPage";
import { PageLoading } from "@/shared/ui/PageLoading";

export default function ExplorePage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <SearchPage />
    </Suspense>
  );
}
