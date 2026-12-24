"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { Notifications } from "@/features/notifications/Notifications";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { returnFocus } from "@/shared/ui/returnFocus";
import { usePanel } from "./panelStore";

// Компютер ва планшет: панел дар паҳлуи меню, саҳифа дар ҷояш мемонад.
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
          onCloseAutoFocus={returnFocus}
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
          <div className="min-h-0 flex-1 overflow-y-auto pb-6">
            <Notifications onNavigate={() => setNotifications(false)} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
