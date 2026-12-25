"use client";

import type { ReactNode } from "react";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { useReport } from "./api";

export function ReportDialog({
  kind,
  targetId,
  note,
  onClose,
}: {
  kind: "POST" | "COMMENT" | "MESSAGE";
  targetId: string;
  note?: ReactNode;
  onClose: () => void;
}) {
  const t = useT();
  const report = useReport(kind, targetId);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={t.interactions.reportTitle}
        className={SMALL_DIALOG}
      >
        <div className="flex flex-col gap-2 p-5">
          {note && (
            <p className="line-clamp-4 pb-2 text-sm break-words text-muted">
              {note}
            </p>
          )}
          {Object.entries(t.interactions.reasons).map(([reason, text]) => (
            <Button
              key={reason}
              variant="secondary"
              size="profile"
              disabled={report.isPending}
              pending={report.isPending && report.variables === reason}
              onClick={() =>
                report.mutate(reason, {
                  onSuccess() {
                    showToast(t.interactions.reported);
                    onClose();
                  },
                })
              }
            >
              {text}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
