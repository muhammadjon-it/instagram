"use client";

import { cn } from "cn";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { MessagesIcon } from "@/features/shell/NavIcons";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { ChatList } from "./ChatList";
import { NewMessage } from "./NewMessage";
import { openNewMessage } from "./newMessageStore";

// Рӯйхат ҳангоми гузариш миёни чатҳо дар ҷояш мемонад. Дар телефон ё рӯйхат, ё чат.
export function DirectLayout({ children }: { children: ReactNode }) {
  const inChat = usePathname().startsWith("/direct/t/");
  return (
    <div
      className={cn(
        "flex md:h-dvh",
        inChat ? "h-dvh" : "h-[calc(100dvh-50px)]",
      )}
    >
      <ChatList />
      <div className={cn("min-w-0 flex-1", !inChat && "max-md:hidden")}>
        {children}
      </div>
      <NewMessage />
    </div>
  );
}

// То интихоби чат (009-AC36).
export function NoChat() {
  const t = useT();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 p-6 text-center">
      <span className="mb-3 flex size-24 items-center justify-center rounded-full border-2 border-ink [&_svg]:size-12 [&_svg]:stroke-1">
        <MessagesIcon />
      </span>
      <h2 className="text-xl">{t.direct.yours}</h2>
      <p className="text-sm text-muted">{t.direct.yoursHint}</p>
      <Button className="mt-4" onClick={openNewMessage}>
        {t.direct.send}
      </Button>
    </div>
  );
}
