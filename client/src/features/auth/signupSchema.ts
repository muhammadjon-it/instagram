import { z } from "zod";

export type SignupForm = {
  email: string;
  password: string;
  username: string;
  birthDate: string;
  displayName: string;
  // Роҳи тасдиқ (R-283). Бо SMS почта лозим нест.
  channel?: "EMAIL" | "SMS";
  phone?: string;
};

const LABEL = "[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?";
const EMAIL = new RegExp(
  `^[A-Za-z0-9.!#$%&'*+/=?^_\`{|}~-]+@${LABEL}(\\.${LABEL})+$`,
);
export const isEmail = (value: string) => EMAIL.test(value);
const USERNAME_CHARS = /^[A-Za-z0-9_.]+$/;
const USERNAME = /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/;
const day = (date: Date) => date.toISOString().slice(0, 10);

function thirteenYearsAgo() {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - 13);
  return day(date);
}

const isRealDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    day(date) === value &&
    value >= "1900-01-01" &&
    value <= day(new Date())
  );
};

// Ҳамон қоидаҳо ва рамзҳо, ки дар server/src/services/authRules.js.
// Паролҳои маъмул ва номҳои бандро танҳо сервер медонад.
const signupSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, "REQUIRED")
      .max(254, "TOO_LONG")
      .regex(EMAIL, "INVALID"),
    password: z
      .string()
      .min(1, "REQUIRED")
      .min(6, "TOO_SHORT")
      .max(128, "TOO_LONG"),
    username: z
      .string()
      .trim()
      .min(1, "REQUIRED")
      .max(30, "TOO_LONG")
      .regex(USERNAME_CHARS, "INVALID")
      .regex(USERNAME, "DOTS"),
    birthDate: z
      .string()
      .min(1, "REQUIRED")
      .refine(isRealDate, "INVALID")
      .refine((value) => value <= thirteenYearsAgo(), "TOO_YOUNG"),
    displayName: z
      .string()
      .trim()
      .max(64, "TOO_LONG")
      .refine((value) => !/\p{Cc}/u.test(value), "INVALID"),
  })
  .refine(
    (form) =>
      form.password.toLowerCase() !== form.username.trim().toLowerCase(),
    { path: ["password"], message: "SAME_AS_USERNAME", when: () => true },
  );

const PHONE = /^(?:\+?992)?\d{9}$/;
export const isPhone = (value: string) =>
  PHONE.test(value.trim().replace(/[\s()-]/g, ""));
const phoneSchema = z
  .string()
  .trim()
  .min(1, "REQUIRED")
  .refine(isPhone, "INVALID");

// Як майдон: рақам навишта шуд — рамз бо SMS, вагарна ба почта.
export const splitContact = (
  contact: string,
): Pick<SignupForm, "email" | "channel" | "phone"> =>
  /^\+?[\d\s()-]+$/.test(contact.trim())
    ? { channel: "SMS", phone: contact, email: "" }
    : { channel: "EMAIL", email: contact };

export type FieldCodes = Partial<Record<keyof SignupForm, string>>;

// Барои ҳар майдон рамзи хатои якум. {} — форма дуруст аст.
export function checkForm(form: SignupForm): FieldCodes {
  const codes: FieldCodes = {};
  for (const { path, message } of signupSchema.safeParse(form).error?.issues ??
    [])
    codes[path[0] as keyof SignupForm] ??= message;
  if (form.channel === "SMS") {
    delete codes.email;
    const issue = phoneSchema.safeParse(form.phone ?? "").error?.issues[0];
    if (issue) codes.phone = issue.message;
  }
  return codes;
}
