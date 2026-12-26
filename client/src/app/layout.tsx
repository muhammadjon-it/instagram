import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/shared/i18n/LocaleProvider";
import { QueryProvider } from "@/shared/api/QueryProvider";
import { OfflineBar } from "@/features/shell/OfflineBar";
import { NavProgress } from "@/shared/ui/NavProgress";
import { Toaster } from "@/shared/ui/toast";
import { readSession } from "@/features/auth/readSession";
import { pickTheme, THEME_COOKIE } from "@/shared/theme";
import { LOCALE_COOKIE, pickLocale } from "@/shared/i18n/locale";
import "./globals.css";

// Лоиҳаи таълимӣ: дар ҷустуҷӯи Google бо сайти расмӣ омехта нашавад.
export const metadata: Metadata = {
  title: "Instagram",
  robots: { index: false, follow: false },
};

// Интихоби ҳисоб аз cookie навтар аст: он метавонад дар дастгоҳи дигар иваз шуда бошад.
// Барои он сервери API-и сустро зиёда аз 1 сония интизор намешавем.
async function readTheme() {
  const saved = (await cookies()).get(THEME_COOKIE)?.value;
  const session = await Promise.race([
    readSession().catch(() => null),
    new Promise<null>((resolve) => setTimeout(resolve, 1000, null)),
  ]);
  return pickTheme(session?.account.theme ?? saved);
}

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
    <html lang={locale} data-theme={(await readTheme()).toLowerCase()}>
      <body>
        <LocaleProvider initial={locale}>
          <QueryProvider>{children}</QueryProvider>
          <NavProgress />
          <OfflineBar />
          <Toaster />
        </LocaleProvider>
      </body>
    </html>
  );
}
