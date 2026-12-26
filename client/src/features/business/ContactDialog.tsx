"use client";

import { Mail, MapPin, Phone } from "lucide-react";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import type { PublicBusiness } from "./api";

export const hasContact = (business: PublicBusiness | null) =>
  Boolean(business && (business.phone || business.email || business.address));

const row = "flex min-h-13 items-center gap-4 rounded-xl px-3 py-2";

// Танҳо он чи соҳиб иҷозат додааст: дигараш аз сервер ҳам намеояд (R-024).
export function ContactDialog({
  business: { phone, email, address },
  onClose,
}: {
  business: PublicBusiness;
  onClose: () => void;
}) {
  const t = useT();
  const text = (label: string, value: string) => (
    <span className="min-w-0 text-sm">
      <span className="block text-muted">{label}</span>
      <span className="block font-semibold break-words">{value}</span>
    </span>
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.business.contact} className={SMALL_DIALOG}>
        <div className="flex flex-col p-3">
          {phone && (
            <a href={`tel:${phone}`} className={`${row} hover:bg-surface`}>
              <Phone className="size-5 shrink-0" aria-hidden="true" />
              {text(t.business.phone, phone)}
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`} className={`${row} hover:bg-surface`}>
              <Mail className="size-5 shrink-0" aria-hidden="true" />
              {text(t.business.email, email)}
            </a>
          )}
          {address && (
            <div className={row}>
              <MapPin className="size-5 shrink-0" aria-hidden="true" />
              {text(t.business.address, address)}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
