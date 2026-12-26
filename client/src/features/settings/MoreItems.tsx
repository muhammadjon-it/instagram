"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Flag,
  LogOut,
  Moon,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { useSyncExternalStore } from "react";
import { useLogout, useMe } from "@/features/auth/session";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { MenuItem, MenuSeparator } from "@/shared/ui/menu";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import { LogoutDialog } from "./LogoutDialog";
import { ReportDialog } from "./ReportDialog";
import { sectionPath } from "./sections";
import { SwitchDialog } from "./SwitchDialog";
import { accountsQuery, useSaveSettings } from "./useSettings";

export type MoreDialog = "report" | "switch" | "logout" | null;

const DARK = "(prefers-color-scheme: dark)";
function followSystem(onChange: () => void) {
  const query = window.matchMedia(DARK);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// Як ҳисоб: баромадан фавран. Чанд ҳисоб: onMany равзанаи «аз ҳамин» ё «аз ҳама»-ро мекушояд.
export function useLeave(onMany: () => void) {
  const t = useT();
  const client = useQueryClient();
  const logout = useLogout();
  async function leave() {
    const { accounts } = await client
      .fetchQuery(accountsQuery)
      .catch(() => ({ accounts: [] }));
    if (accounts.length > 1) onMany();
    else
      logout.mutate(
        { all: false },
        { onError: (error) => showToast(errorText(t, error), "error") },
      );
  }
  return { leave, pending: logout.isPending };
}

// Бандҳои 005 дар менюи More (R-032).
export function MoreItems({
  onOpen,
}: {
  onOpen: (dialog: MoreDialog) => void;
}) {
  const t = useT();
  const text = t.settings.more;
  const { theme } = useMe();
  const save = useSaveSettings();
  const { leave, pending } = useLeave(() => onOpen("logout"));
  const systemDark = useSyncExternalStore(
    followSystem,
    () => window.matchMedia(DARK).matches,
    () => false,
  );
  const dark = theme === "DARK" || (theme === "SYSTEM" && systemDark);
  const ThemeIcon = dark ? Sun : Moon;
  return (
    <>
      <MenuItem asChild>
        <SafeLink href="/settings">
          <Settings className="size-5" aria-hidden="true" />
          {t.settings.title}
        </SafeLink>
      </MenuItem>
      <MenuItem asChild>
        <SafeLink href={sectionPath("activity")}>
          <Activity className="size-5" aria-hidden="true" />
          {t.settings.sections.activity.title}
        </SafeLink>
      </MenuItem>
      <MenuItem
        onSelect={(event) => {
          event.preventDefault();
          save.mutate({ theme: dark ? "LIGHT" : "DARK" });
        }}
      >
        <ThemeIcon className="size-5" aria-hidden="true" />
        {dark ? text.toLight : text.toDark}
      </MenuItem>
      <MenuItem onSelect={() => onOpen("report")}>
        <Flag className="size-5" aria-hidden="true" />
        {text.report}
      </MenuItem>
      <MenuSeparator />
      <MenuItem onSelect={() => onOpen("switch")}>
        <Users className="size-5" aria-hidden="true" />
        {text.switch}
      </MenuItem>
      <MenuItem disabled={pending} onSelect={leave}>
        <LogOut className="size-5" aria-hidden="true" />
        {t.auth.logout}
      </MenuItem>
    </>
  );
}

// Берун аз меню: меню пӯшида мешавад, равзана мемонад.
export function MoreDialogs({
  open,
  onClose,
}: {
  open: MoreDialog;
  onClose: () => void;
}) {
  if (open === "report") return <ReportDialog onClose={onClose} />;
  if (open === "switch") return <SwitchDialog onClose={onClose} />;
  if (open === "logout") return <LogoutDialog onClose={onClose} />;
  return null;
}
