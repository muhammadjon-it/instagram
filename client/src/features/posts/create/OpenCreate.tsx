"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useMe } from "@/features/auth/session";
import { FeedSkeleton } from "../PostSkeleton";
import { openCreate } from "./createStore";

// Суроғаи /create/post ҳамон равзанаро болои Home мекушояд.
export function OpenCreate() {
  const router = useRouter();
  const { id } = useMe();
  useEffect(() => {
    openCreate(id);
    router.replace("/");
  }, [id, router]);
  return <FeedSkeleton />;
}
