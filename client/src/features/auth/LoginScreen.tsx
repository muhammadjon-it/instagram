"use client";

import { LanguageSelect } from "@/shared/i18n/LanguageSelect";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Logo } from "@/shared/ui/Logo";
import { LoginArt } from "./LoginArt";
import { LoginForm } from "./LoginForm";

export function LoginScreen() {
  const t = useT();
  return (
    <main className="grid min-h-dvh desktop:grid-cols-[1fr_minmax(400px,40%)]">
      <section className="hidden flex-col items-center justify-center gap-10 overflow-hidden p-10 desktop:flex">
        <Logo className="size-16 self-start" />
        <LoginArt />
        <p className="max-w-xl text-center text-4xl leading-tight font-semibold text-balance">
          {t.auth.login.headline}
        </p>
      </section>
      <section className="flex flex-col border-line px-6 py-6 desktop:border-l desktop:px-12">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
          <Logo className="mx-auto mb-10 size-16 desktop:hidden" />
          <LoginForm />
        </div>
        <footer className="mt-8 flex justify-center">
          <LanguageSelect />
        </footer>
      </section>
    </main>
  );
}
