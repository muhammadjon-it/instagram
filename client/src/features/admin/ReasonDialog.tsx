"use client";

import { useState } from "react";
import { DANGER, SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/shared/ui/dialog";
import { REASONS, type Reason } from "./api";

// Тасдиқ бо сабаб. first: сабабе, ки шикояткунандагон бештар навиштаанд.
export function ReasonDialog({
  title,
  text,
  action,
  first = "SPAM",
  pending,
  onConfirm,
  onClose,
}: {
  title: string;
  text: string;
  action: string;
  first?: Reason;
  pending: boolean;
  onConfirm: (reason: Reason) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [reason, setReason] = useState<Reason>(first);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={title} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-3 p-5">
          <p className="text-center text-sm text-muted">{text}</p>
          <fieldset className="mb-2 flex flex-wrap justify-center gap-2">
            <legend className="sr-only">{t.admin.reason}</legend>
            {REASONS.map((value) => (
              <label
                key={value}
                className="flex min-h-10 cursor-pointer items-center rounded-full border border-line px-4 text-sm has-checked:border-ink has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-2 has-focus-visible:outline-primary"
              >
                <input
                  type="radio"
                  name="reason"
                  className="sr-only"
                  checked={reason === value}
                  onChange={() => setReason(value)}
                />
                {t.interactions.reasons[value]}
              </label>
            ))}
          </fieldset>
          <Button
            size="profile"
            variant="danger"
            className={DANGER}
            pending={pending}
            onClick={() => onConfirm(reason)}
          >
            {action}
          </Button>
          <DialogClose asChild>
            <Button size="profile" variant="secondary">
              {t.admin.cancel}
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
