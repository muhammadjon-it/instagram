import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { readSession } from "@/features/auth/readSession";
import { SessionProvider } from "@/features/auth/SessionProvider";
import { AdminPanel } from "@/features/admin/AdminPanel";
import { AppShell } from "@/features/shell/AppShell";
import { AppSkeleton } from "@/features/shell/AppSkeleton";
import { AccountLocaleProvider } from "@/shared/i18n/LocaleProvider";

// Саҳифаҳои дохилӣ: то санҷиши сессия Skeleton, бе сессия саҳифаи вуруд.
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppSkeleton />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: ReactNode }) {
  const session = await readSession();
  if (!session) redirect("/login");
  return (
    <AccountLocaleProvider initial={session.account.language}>
      <SessionProvider session={session}>
        {/* Admin ғайр аз панел чизе надорад (043-AC17). */}
        {session.account.role === "ADMIN" ? (
          <AdminPanel />
        ) : (
          <AppShell>{children}</AppShell>
        )}
      </SessionProvider>
    </AccountLocaleProvider>
  );
}
