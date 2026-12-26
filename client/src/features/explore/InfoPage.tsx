"use client";

import { cn } from "cn";
import { useT } from "@/shared/i18n/LocaleProvider";
import { LanguageSelect } from "@/shared/i18n/LanguageSelect";
import { Button } from "@/shared/ui/button";
import { Logo } from "@/shared/ui/Logo";
import { SafeLink } from "@/shared/ui/SafeLink";

export const INFO = ["about", "help", "privacy", "terms"] as const;
export type InfoId = (typeof INFO)[number];

export function InfoLinks({ className }: { className?: string }) {
  const t = useT();
  return (
    <ul className={cn("flex flex-wrap gap-x-3 text-xs text-muted", className)}>
      {INFO.map((id) => (
        <li key={id}>
          <SafeLink
            href={`/${id}`}
            className="flex min-h-8 items-center hover:underline"
          >
            {t.explore.info[id].title}
          </SafeLink>
        </li>
      ))}
    </ul>
  );
}

// About, Help, Privacy ва Terms: бе вуруд ҳам кушода мешаванд (012-AC17).
export function InfoPage({ id }: { id: InfoId }) {
  const t = useT();
  const { title, text } = t.explore.info[id];
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col px-4 py-4">
      <header className="flex items-center justify-between">
        <SafeLink
          href="/"
          aria-label="Instagram"
          className="flex size-11 items-center"
        >
          <Logo className="size-7" />
        </SafeLink>
        <LanguageSelect />
      </header>
      <main className="flex-1 py-8">
        <h1 className="pb-4 text-2xl font-bold">{title}</h1>
        {text.map((line) => (
          <p key={line} className="pb-3 leading-relaxed">
            {line}
          </p>
        ))}
        <Button asChild variant="secondary" size="profile" className="mt-4">
          <SafeLink href="/">{t.explore.infoBack}</SafeLink>
        </Button>
      </main>
      <InfoLinks className="border-t border-line py-4" />
    </div>
  );
}
