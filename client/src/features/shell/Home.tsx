"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLogout, useMe } from "@/features/auth/session";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Logo } from "@/shared/ui/Logo";
import { Skeleton } from "@/shared/ui/skeleton";

export function Home() {
  const t = useT();
  const router = useRouter();
  const { data: account, error, refetch, isFetching } = useMe();
  const logout = useLogout();
  const guest = error?.status === 401;

  useEffect(() => {
    if (guest) router.replace("/login");
  }, [guest, router]);

  if (error && !guest)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
        <p role="alert">{errorText(t, error)}</p>
        <Button pending={isFetching} onClick={() => refetch()}>
          {t.common.retry}
        </Button>
      </main>
    );
  if (!account)
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-4 p-6" aria-busy>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-96" />
      </main>
    );
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col p-6">
      <header className="flex items-center justify-between">
        <Logo className="size-8" />
        <Button
          variant="secondary"
          pending={logout.isPending}
          onClick={() => logout.mutate()}
        >
          {t.auth.logout}
        </Button>
      </header>
      {logout.error && (
        <p role="alert" className="mt-3 text-sm text-danger-ink">
          {errorText(t, logout.error)}
        </p>
      )}
      <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
        <h1 className="text-xl font-semibold">
          {account.displayName ?? account.username}
        </h1>
        <p className="text-muted">@{account.username}</p>
        <p className="mt-6">{t.shell.empty}</p>
      </div>
    </main>
  );
}
