import type { ReactNode } from "react";
import { SettingsShell } from "@/features/settings/SettingsShell";

export default function AccountsLayout({ children }: { children: ReactNode }) {
  return <SettingsShell>{children}</SettingsShell>;
}
