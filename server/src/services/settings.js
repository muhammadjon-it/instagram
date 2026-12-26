import { invalid } from "../utils/errors.js";
import { NOTIFICATION_KINDS } from "./notify.js";
import { LANGUAGES } from "./authRules.js";

const TAG_POLICIES = ["EVERYONE", "FOLLOWING", "NOBODY"];
const THEMES = ["LIGHT", "DARK", "SYSTEM"];
export const MAX_REPORT = 1000;

// Танҳо номи IANA (Asia/Dushanbe), на "+05:00".
export function isTimeZone(value) {
  if (typeof value !== "string" || !/^[A-Za-z]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const RULES = {
  theme: (value) => THEMES.includes(value),
  language: (value) => LANGUAGES.includes(value),
  // null: минтақаи браузер
  timeZone: (value) => value === null || isTimeZone(value),
  // Рӯйхати пурраи навъҳои хомӯш (005-AC32)
  mutedNotifications: (value) =>
    Array.isArray(value) &&
    new Set(value).size === value.length &&
    value.every((kind) => NOTIFICATION_KINDS.includes(kind)),
  activeStatus: (value) => typeof value === "boolean",
  tagPolicy: (value) => TAG_POLICIES.includes(value),
  tagApproval: (value) => typeof value === "boolean",
};

const toSettings = ({
  theme,
  language,
  timeZone,
  mutedNotifications,
  activeStatus,
  tagPolicy,
  tagApproval,
}) => ({
  theme,
  language,
  timeZone,
  mutedNotifications,
  activeStatus,
  tagPolicy,
  tagApproval,
});

export function createSettingsService(db) {
  return {
    async read(accountId) {
      return toSettings(
        await db.profile.findUniqueOrThrow({ where: { accountId } }),
      );
    },
    async update(accountId, input) {
      const fields = Object.keys(input);
      if (!fields.length) throw invalid("settings", "REQUIRED");
      for (const field of fields)
        if (!Object.hasOwn(RULES, field) || !RULES[field](input[field]))
          throw invalid(field);
      return toSettings(
        await db.profile.update({ where: { accountId }, data: input }),
      );
    },
    async report(accountId, text) {
      if (typeof text !== "string" || !text.trim())
        throw invalid("text", "REQUIRED");
      const value = text.trim();
      if (value.length > MAX_REPORT) throw invalid("text", "TOO_LONG");
      if (!value.isWellFormed() || value.includes("\0")) throw invalid("text");
      await db.problemReport.create({ data: { accountId, text: value } });
    },
  };
}
