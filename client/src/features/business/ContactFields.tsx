"use client";

import { Toggle } from "@/features/profile/Toggle";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Field } from "@/shared/ui/input";
import type { ContactField } from "./api";
import { FIELDS, type Contact } from "./contact";

const input = {
  phone: { type: "tel", autoComplete: "tel", maxLength: 30 },
  email: { type: "email", autoCapitalize: "none", maxLength: 254 },
  address: { type: "text", maxLength: 200 },
} as const;

// Ҳар маълумот иҷозати худро дорад. Майдони холиро нишон додан мумкин нест (R-024).
export function ContactFields({
  contact,
  wrong,
  onChange,
}: {
  contact: Contact;
  wrong: readonly ContactField[];
  onChange: (contact: Contact) => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{t.business.contactHint}</p>
      {FIELDS.map((field) => {
        const { value, show } = contact[field];
        const set = (change: Partial<Contact[ContactField]>) =>
          onChange({ ...contact, [field]: { value, show, ...change } });
        return (
          <div key={field} className="flex flex-col gap-1">
            <Field
              {...input[field]}
              name={field}
              label={t.business[field]}
              className="rounded-xl"
              value={value}
              error={
                wrong.includes(field) ? t.business.errors[field] : undefined
              }
              onChange={(event) => set({ value: event.target.value })}
            />
            <div className="px-1 text-sm">
              <Toggle
                label={t.business.show[field]}
                checked={show && Boolean(value.trim())}
                disabled={!value.trim()}
                onChange={(on) => set({ show: on })}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
