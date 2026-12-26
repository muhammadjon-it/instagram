"use client";

import type { ComponentType } from "react";
import { BusinessSection } from "@/features/business/BusinessSection";
import { ContentSection } from "@/features/explore/ContentSection";
import { EditProfile } from "@/features/profile/EditProfile";
import { ListsSection } from "@/features/lists/ListsSection";
import { WatchHistory } from "@/features/reels/WatchHistory";
import { CloseFriends } from "@/features/stories/CloseFriends";
import { AccountSection } from "./AccountSection";
import { ActivitySection } from "./ActivitySection";
import { AppearanceSection } from "./AppearanceSection";
import { DataSection } from "./DataSection";
import { DevicesSection } from "./DevicesSection";
import { LanguageSection } from "./LanguageSection";
import { NotificationsSection } from "./NotificationsSection";
import { PasswordSection } from "./PasswordSection";
import { PrivacySection } from "./PrivacySection";
import type { SectionId } from "./sections";
import { TwoFactorSection } from "./TwoFactorSection";

const screens: Record<SectionId, ComponentType> = {
  "edit-profile": EditProfile,
  password: PasswordSection,
  "two-factor": TwoFactorSection,
  sessions: DevicesSection,
  privacy: PrivacySection,
  "close-friends": CloseFriends,
  lists: ListsSection,
  content: ContentSection,
  notifications: NotificationsSection,
  activity: ActivitySection,
  history: WatchHistory,
  language: LanguageSection,
  appearance: AppearanceSection,
  business: BusinessSection,
  data: DataSection,
  account: AccountSection,
};

export function SettingsSection({ id }: { id: SectionId }) {
  const Screen = screens[id];
  return <Screen />;
}
