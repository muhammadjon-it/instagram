"use client";

import { LanguageSelect } from "@/shared/i18n/LanguageSelect";
import { Logo } from "@/shared/ui/Logo";
import { SignupForm } from "./SignupForm";

export function SignupScreen() {
  return (
    <main className="flex min-h-dvh flex-col px-6 py-6">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <Logo className="mb-6 size-12" />
        <SignupForm />
      </div>
      <footer className="mt-8 flex justify-center">
        <LanguageSelect />
      </footer>
    </main>
  );
}
