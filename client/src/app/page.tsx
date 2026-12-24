import { messages } from "@/shared/i18n/messages";

export default function HomePage() {
  return (
    <main className="p-6 text-xl font-semibold">
      {messages.tg.common.appName}
    </main>
  );
}
