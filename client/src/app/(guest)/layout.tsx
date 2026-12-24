import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { readSession } from "@/features/auth/readSession";
import { AppSkeleton } from "@/features/shell/AppSkeleton";

// Саҳифаҳои меҳмон: корбари воридшуда рост ба Home меравад.
export default function GuestLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppSkeleton />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: ReactNode }) {
  // Агар API хомӯш бошад, форма кушода мешавад ва худаш хаторо нишон медиҳад.
  const session = await readSession().catch(() => null);
  if (session) redirect("/");
  return children;
}
