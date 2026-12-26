"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FeedSkeleton } from "@/features/posts/PostSkeleton";
import { openReelCreate } from "./reelStore";

// Суроғаи /create/reel ҳамон равзанаро болои Home мекушояд.
export function OpenCreateReel() {
  const router = useRouter();
  useEffect(() => {
    openReelCreate();
    router.replace("/");
  }, [router]);
  return <FeedSkeleton />;
}
