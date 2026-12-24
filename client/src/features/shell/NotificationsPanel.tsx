"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { usePanel } from "./panelStore";

// Компютер ва планшет: панел дар паҳлуи меню, саҳифа дар ҷояш мемонад. Мундариҷаро 007 месозад.
export function NotificationsPanel() {
  const t = useT();
  const { notifications, setNotifications } = usePanel();
  return (
    <Dialog.Root
      open={notifications}
      onOpenChange={setNotifications}
      modal={false}
    >
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(event) => {
            // Худи тугмаи меню панелро мепӯшад, вагарна он дарҳол аз нав кушода мешавад.
            const target = event.target as Element;
            if (target.closest("[data-notifications]")) event.preventDefault();
          }}
          className="fixed inset-y-0 left-18 z-40 flex w-115 max-w-[calc(100vw-72px)] flex-col border-r border-line bg-popover shadow-xl max-md:hidden"
        >
          <div className="flex items-center justify-between p-6">
            <Dialog.Title className="text-2xl font-bold">
              {t.shell.notifications}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t.common.close}>
                <X aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>
          <p className="p-6 text-center text-muted">{t.common.notReady}</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
