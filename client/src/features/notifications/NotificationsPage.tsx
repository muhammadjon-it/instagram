"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Notifications } from "./Notifications";

export function NotificationsPage() {
  const t = useT();
  return (
    <div className="pt-4 pb-6">
      <h1 className="px-4 pb-4 text-xl font-bold md:px-6">
        {t.notifications.title}
      </h1>
      <Notifications />
    </div>
  );
}
