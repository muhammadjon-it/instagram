"use client";

import { useMe } from "@/features/auth/session";
import { useT } from "@/shared/i18n/LocaleProvider";
import { themes } from "@/shared/theme";
import { ChoiceGroup } from "./ChoiceGroup";
import { useSaveSettings } from "./useSettings";

export function AppearanceSection() {
  const t = useT();
  const { theme } = useMe();
  const save = useSaveSettings();
  return (
    <ChoiceGroup
      legend={t.settings.theme}
      value={theme}
      options={themes.map((value) => ({
        value,
        label: t.settings.themes[value],
        hint: value === "SYSTEM" ? t.settings.systemHint : undefined,
      }))}
      onChange={(value) => save.mutate({ theme: value })}
    />
  );
}
