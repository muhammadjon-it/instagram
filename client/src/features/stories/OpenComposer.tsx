"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FeedSkeleton } from "@/features/posts/PostSkeleton";
import { openComposer } from "./composerStore";

// Суроғаи /create/story ҳамон равзанаро болои Home мекушояд.
export function OpenComposer() {
  const router = useRouter();
  useEffect(() => {
    openComposer();
    router.replace("/");
  }, [router]);
  return <FeedSkeleton />;
}
