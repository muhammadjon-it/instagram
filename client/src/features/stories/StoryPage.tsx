"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { startProgress } from "@/shared/ui/NavProgress";
import { Viewer } from "./StoryViewer";

// Пайванди мустақим: маҳз ҳамон Story, баъди бастан профили муаллиф (008-AC36).
export function StoryPage({ username, id }: { username: string; id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <Viewer
      source={{ kind: "story", id }}
      onClose={() => {
        setOpen(false);
        startProgress(`/${username}`);
        router.replace(`/${username}`);
      }}
    />
  );
}
