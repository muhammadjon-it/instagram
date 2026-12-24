import { LanguageSelect } from "@/shared/i18n/LanguageSelect";

export default function HomePage() {
  return (
    <main className="flex items-center justify-between p-6 text-xl font-semibold">
      <h1>Instagram</h1>
      <LanguageSelect />
    </main>
  );
}
