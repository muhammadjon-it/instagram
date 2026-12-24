"use client";

import { useId, useSyncExternalStore } from "react";
import { useMe } from "@/features/auth/session";
import { formatDateTime } from "@/shared/i18n/dates";
import { localeNames } from "@/shared/i18n/LanguageSelect";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { locales } from "@/shared/i18n/locale";
import { Select } from "@/shared/ui/select";
import { ChoiceGroup } from "./ChoiceGroup";
import { useSaveSettings } from "./useSettings";

const noChange = () => () => {};
let zones: string[] | undefined;
// Рӯйхат танҳо дар браузер: дар сервер он метавонад дигар бошад.
const allZones = () => (zones ??= Intl.supportedValuesOf("timeZone"));
const noZones: string[] = [];

const offset = (timeZone: string) =>
  new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "shortOffset" })
    .formatToParts()
    .find((part) => part.type === "timeZoneName")!
    .value.replace("GMT", "UTC");

export function LanguageSection() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const save = useSaveSettings();
  const id = useId();
  const list = useSyncExternalStore(noChange, allZones, () => noZones);
  const names =
    timeZone && !list.includes(timeZone) ? [timeZone, ...list] : list;
  return (
    <div className="flex flex-col gap-8">
      <ChoiceGroup
        legend={t.common.language}
        value={locale}
        options={locales.map((value) => ({
          value,
          label: localeNames[value],
          lang: value,
        }))}
        onChange={(language) => save.mutate({ language })}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          {t.settings.timeZone}
        </label>
        <Select
          id={id}
          value={timeZone ?? ""}
          onChange={(event) =>
            save.mutate({ timeZone: event.target.value || null })
          }
        >
          <option value="">{t.settings.browserZone}</option>
          {names.map((name) => (
            <option key={name} value={name}>
              {name.replaceAll("_", " ")} ({offset(name)})
            </option>
          ))}
        </Select>
        {list.length > 0 && (
          <p className="text-sm text-muted">
            {t.settings.now(formatDateTime(new Date(), locale, timeZone))}
          </p>
        )}
      </div>
    </div>
  );
}
