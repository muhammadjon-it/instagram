import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/shared/i18n/LocaleProvider";
import { QueryProvider } from "@/shared/api/QueryProvider";
import { OfflineBar } from "@/features/shell/OfflineBar";
import { Toaster } from "@/shared/ui/toast";
import { LOCALE_COOKIE, pickLocale } from "@/shared/i18n/locale";
import "./globals.css";

export const metadata: Metadata = { title: "Instagram" };

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = pickLocale(
    (await cookies()).get(LOCALE_COOKIE)?.value,
    (await headers()).get("accept-language"),
  );
  return (
    <html lang={locale}>
      <body>
        <LocaleProvider initial={locale}>
          <QueryProvider>{children}</QueryProvider>
          <OfflineBar />
          <Toaster />
        </LocaleProvider>
      </body>
    </html>
  );
}
