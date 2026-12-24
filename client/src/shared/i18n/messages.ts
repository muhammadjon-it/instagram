// Матнҳои ҳар feature зери номи худаш: messages.tg.profile.title
import auth from "@/features/auth/messages";
import posts from "@/features/posts/messages";
import interactions from "@/features/interactions/messages";
import stories from "@/features/stories/messages";
import reels from "@/features/reels/messages";
import explore from "@/features/explore/messages";
import groups from "@/features/groups/messages";
import calls from "@/features/calls/messages";
import profile from "@/features/profile/messages";
import settings from "@/features/settings/messages";
import notifications from "@/features/notifications/messages";
import search from "@/features/search/messages";
import direct from "@/features/direct/messages";
import business from "@/features/business/messages";
import common from "./common";

const parts = {
  common,
  auth,
  posts,
  interactions,
  stories,
  reels,
  explore,
  groups,
  calls,
  profile,
  settings,
  notifications,
  search,
  direct,
  business,
};

export const locales = ["tg", "ru", "en"] as const;

export type Locale = (typeof locales)[number];

// Шакли матнҳо аз забони tg гирифта мешавад
export type Messages = {
  [Name in keyof typeof parts]: (typeof parts)[Name]["tg"];
};

export const messages = Object.fromEntries(
  locales.map((locale) => [
    locale,
    Object.fromEntries(
      Object.entries(parts).map(([name, part]) => [name, part[locale]]),
    ),
  ]),
) as Record<Locale, Messages>;
