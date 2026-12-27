// Матнҳои ҳар feature зери номи худаш: messages.tg.profile.title
import admin from "@/features/admin/messages";
import auth from "@/features/auth/messages";
import posts from "@/features/posts/messages";
import extras from "@/features/posts/extraMessages";
import options from "@/features/posts/options/messages";
import postTools from "@/features/posts/toolMessages";
import interactions from "@/features/interactions/messages";
import stories from "@/features/stories/messages";
import storyExtras from "@/features/stories/extraMessages";
import reels from "@/features/reels/messages";
import explore from "@/features/explore/messages";
import groups from "@/features/groups/messages";
import live from "@/features/live/messages";
import calls from "@/features/calls/messages";
import profile from "@/features/profile/messages";
import chatCards from "@/features/direct/cardMessages";
import reelExtras from "@/features/reels/extraMessages";
import ads from "@/features/ads/messages";
import lists from "@/features/lists/messages";
import channels from "@/features/channels/messages";
import profileExtras from "@/features/profile/extraMessages";
import shell from "@/features/shell/messages";
import settings from "@/features/settings/messages";
import notifications from "@/features/notifications/messages";
import search from "@/features/search/messages";
import direct from "@/features/direct/messages";
import chatExtras from "@/features/direct/extraMessages";
import notes from "@/features/notes/messages";
import instants from "@/features/instants/messages";
import business from "@/features/business/messages";
import common from "./common";
import errors from "./errors";
import topics from "./topics";
import { locales, type Locale } from "./locale";

const parts = {
  common,
  errors,
  topics,
  admin,
  auth,
  posts,
  extras,
  options,
  interactions,
  stories,
  storyExtras,
  reels,
  explore,
  groups,
  live,
  calls,
  profile,
  profileExtras,
  chatCards,
  reelExtras,
  ads,
  lists,
  postTools,
  channels,
  settings,
  shell,
  notifications,
  search,
  direct,
  chatExtras,
  notes,
  instants,
  business,
};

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
