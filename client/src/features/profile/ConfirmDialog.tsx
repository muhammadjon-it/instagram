"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/shared/ui/dialog";

// Равзанаҳои хурди профил дар компютер 400px-анд.
export const SMALL_DIALOG = "md:w-[400px]";
// Сурхи торик: матни сафед дар он ба осонӣ хонда мешавад (WCAG AA), дар #ed4956 не.
export const DANGER = "bg-[#c7253a]";

// Тасдиқи амал. Бекор ё Esc ҳеҷ чизро иваз намекунад.
export function ConfirmDialog({
  title,
  text,
  action,
  danger = false,
  pending,
  onConfirm,
  onClose,
  extra,
}: {
  title: string;
  text?: string;
  action: string;
  danger?: boolean;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
  // Амали дуюм, масалан «Нигоҳ доштани Draft»
  extra?: false | { label: string; pending: boolean; run: () => void };
}) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={title} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-3 p-5">
          {text && (
            <p className="pb-2 text-center text-sm text-muted">{text}</p>
          )}
          <Button
            size="profile"
            variant={danger ? "danger" : "primary"}
            className={danger ? DANGER : undefined}
            pending={pending}
            onClick={onConfirm}
          >
            {action}
          </Button>
          {extra && (
            <Button
              size="profile"
              variant="secondary"
              pending={extra.pending}
              onClick={extra.run}
            >
              {extra.label}
            </Button>
          )}
          <DialogClose asChild>
            <Button size="profile" variant="secondary">
              {t.profile.cancel}
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
