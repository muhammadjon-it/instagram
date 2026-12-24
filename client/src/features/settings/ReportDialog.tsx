"use client";

import { useMutation } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { FormError } from "@/features/auth/FormError";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { submitOnCtrlEnter } from "@/shared/ui/submitOnEnter";
import { showToast } from "@/shared/ui/toast";
import { post } from "./useSettings";

const MAX = 1000; // ҳамон ҳад дар server/src/services/settings.js

export function ReportDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const text = t.settings.report;
  const id = useId();
  const [value, setValue] = useState("");
  const send = useMutation({
    mutationFn: () => post("/settings/problems", { text: value }),
    onSuccess() {
      showToast(text.sent);
      onClose();
    },
  });
  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (value.trim() && !send.isPending) send.mutate();
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.settings.more.report} className={SMALL_DIALOG}>
        <form onSubmit={submit} className="flex flex-col gap-3 p-5">
          <label htmlFor={id} className="text-sm font-semibold">
            {text.label}
          </label>
          <textarea
            id={id}
            rows={6}
            maxLength={MAX}
            value={value}
            aria-describedby={`${id}-count`}
            onKeyDown={submitOnCtrlEnter}
            onChange={(event) => setValue(event.target.value)}
            className="w-full resize-none rounded-xl border border-line bg-bg p-3 text-base"
          />
          <p id={`${id}-count`} className="text-right text-xs text-muted">
            {value.length} / {MAX}
          </p>
          <FormError
            error={send.error}
            pending={send.isPending}
            onRetry={() => submit()}
          />
          <Button
            type="submit"
            size="profile"
            pending={send.isPending}
            disabled={!value.trim()}
          >
            {text.send}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
