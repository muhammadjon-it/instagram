import { Suspense } from "react";
import { Feed } from "@/features/posts/Feed";
import Loading from "./loading";

export default function HomePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Feed />
    </Suspense>
  );
}
