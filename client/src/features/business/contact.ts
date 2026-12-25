import { z } from "zod";
import { isEmail } from "@/features/auth/signupSchema";
import type { Business, ContactField } from "./api";

export const FIELDS = ["phone", "email", "address"] as const;
const SHOW = {
  phone: "showPhone",
  email: "showEmail",
  address: "showAddress",
} as const;

export type Contact = Record<ContactField, { value: string; show: boolean }>;

export const toContact = (business: Business): Contact => ({
  phone: { value: business.phone ?? "", show: business.showPhone },
  email: { value: business.email ?? "", show: business.showEmail },
  address: { value: business.address ?? "", show: business.showAddress },
});

// Сервер ҳаминро дубора месанҷад (services/business.js).
const rules: Record<ContactField, z.ZodType<string>> = {
  phone: z
    .string()
    .refine((v) => /^\+?\d{7,15}$/.test(v.replace(/[\s()-]/g, ""))),
  email: z.string().max(254).refine(isEmail),
  address: z
    .string()
    .max(200)
    .refine((v) => !/\p{Cc}/u.test(v)),
};
export const wrongFields = (contact: Contact) =>
  FIELDS.filter((field) => {
    const value = contact[field].value.trim();
    return value && !rules[field].safeParse(value).success;
  });

export const toBody = (contact: Contact) =>
  Object.fromEntries(
    FIELDS.flatMap((field) => {
      const value = contact[field].value.trim();
      return [
        [field, value || null],
        [SHOW[field], Boolean(value) && contact[field].show],
      ];
    }),
  );
