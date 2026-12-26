import {
  Activity,
  Bell,
  BriefcaseBusiness,
  CircleUserRound,
  Database,
  Globe,
  History,
  KeyRound,
  ListChecks,
  Lock,
  MonitorSmartphone,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  SunMoon,
  UserRoundX,
} from "lucide-react";
import type { Messages } from "@/shared/i18n/messages";

// Ҳар бахш суроғаи худро дорад: /settings/<id>. Матнҳо: messages.ts → sections.
export const sections = [
  { id: "edit-profile", icon: CircleUserRound },
  { id: "password", icon: KeyRound },
  { id: "two-factor", icon: ShieldCheck },
  { id: "sessions", icon: MonitorSmartphone },
  { id: "privacy", icon: Lock },
  { id: "close-friends", icon: Star },
  { id: "lists", icon: ListChecks },
  { id: "content", icon: SlidersHorizontal },
  { id: "notifications", icon: Bell },
  { id: "activity", icon: Activity },
  { id: "history", icon: History },
  { id: "language", icon: Globe },
  { id: "appearance", icon: SunMoon },
  { id: "business", icon: BriefcaseBusiness },
  { id: "data", icon: Database },
  { id: "account", icon: UserRoundX },
] as const;

export type SectionId = (typeof sections)[number]["id"];

// Таҳрири профил мисли Instagram суроғаи худро дорад.
export const EDIT_PROFILE = "/accounts/edit";
export const sectionPath = (id: SectionId) =>
  id === "edit-profile" ? EDIT_PROFILE : `/settings/${id}`;

export const isSection = (id: string): id is SectionId =>
  sections.some((section) => section.id === id);

// Ҷустуҷӯ дар ном ва тавсифи бахш.
export function findSections(t: Messages, search: string) {
  const text = search.trim().toLowerCase();
  return sections.filter(({ id }) => {
    const { title, hint } = t.settings.sections[id];
    return `${title} ${hint}`.toLowerCase().includes(text);
  });
}
