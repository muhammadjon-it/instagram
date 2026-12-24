"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Flag, LogOut, Moon, Settings, Sun, Users } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useLogout, useMe } from "@/features/auth/session";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { MenuItem, MenuSeparator } from "@/shared/ui/menu";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import { LogoutDialog } from "./LogoutDialog";
import { ReportDialog } from "./ReportDialog";
import { SwitchDialog } from "./SwitchDialog";
import { accountsQuery, useSaveSettings } from "./useSettings";

export type MoreDialog = "report" | "switch" | "logout" | null;

const DARK = "(prefers-color-scheme: dark)";
function followSystem(onChange: () => void) {
  const query = window.matchMedia(DARK);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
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
  const client = useQueryClient();
  const save = useSaveSettings();
  const logout = useLogout();
  const systemDark = useSyncExternalStore(
    followSystem,
    () => window.matchMedia(DARK).matches,
    () => false,
  );
  const dark = theme === "DARK" || (theme === "SYSTEM" && systemDark);
  const ThemeIcon = dark ? Sun : Moon;

  // Як ҳисоб: фавран. Чанд ҳисоб: «аз ҳамин» ё «аз ҳама».
  async function leave() {
    const { accounts } = await client
      .fetchQuery(accountsQuery)
      .catch(() => ({ accounts: [] }));
    if (accounts.length > 1) onOpen("logout");
    else
      logout.mutate(
        { all: false },
        { onError: (error) => showToast(errorText(t, error), "error") },
      );
  }
  return (
    <>
      <MenuItem asChild>
        <SafeLink href="/settings">
          <Settings className="size-5" aria-hidden="true" />
          {t.settings.title}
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
      <MenuItem disabled={logout.isPending} onSelect={leave}>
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
