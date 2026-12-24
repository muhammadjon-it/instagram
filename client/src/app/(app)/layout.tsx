import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { readSession } from "@/features/auth/readSession";
import { SessionProvider } from "@/features/auth/SessionProvider";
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
        <AppShell>{children}</AppShell>
      </SessionProvider>
    </AccountLocaleProvider>
  );
}
