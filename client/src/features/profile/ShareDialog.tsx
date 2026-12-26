"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { SharePanel } from "@/features/direct/SharePanel";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { SMALL_DIALOG } from "./ConfirmDialog";
import { qrMatrix } from "./qr";
import { QR_BORDER, QrCode } from "./QrCode";

function download(matrix: boolean[][], name: string) {
  const scale = 16;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = (matrix.length + QR_BORDER * 2) * scale;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000";
  matrix.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark)
        context.fillRect(
          (x + QR_BORDER) * scale,
          (y + QR_BORDER) * scale,
          scale,
          scale,
        );
    }),
  );
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${name}-qr.png`;
  link.click();
}

const noChange = () => () => {};

export function ShareDialog({
  id,
  username,
  qrOnly = false,
  onClose,
}: {
  id: string;
  username: string;
  qrOnly?: boolean; // танҳо QR-код ва боргирии он
  onClose: () => void;
}) {
  const t = useT();
  const url = `${window.location.origin}/${username}`;
  const matrix = useMemo(() => qrMatrix(url), [url]);
  const canShare = useSyncExternalStore(
    noChange,
    () => typeof navigator.share === "function",
    () => false,
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.profile.copied);
    } catch {
      showToast(t.profile.copyFailed, "error");
    }
  }
  const [sending, setSending] = useState(false);
  if (sending)
    return (
      <SharePanel
        card={{ kind: "PROFILE", id }}
        path={`/${username}`}
        onClose={onClose}
      />
    );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={qrOnly ? t.profile.qrTitle : t.profile.share}
        className={SMALL_DIALOG}
      >
        <div className="flex flex-col gap-3 p-5">
          <div className="mx-auto mb-2 flex w-full max-w-72 flex-col items-center gap-3 rounded-[28px] bg-white p-5 text-[#0c1014] ring-1 ring-line">
            {matrix && (
              <QrCode matrix={matrix} label={t.profile.qr(username)} />
            )}
            <p className="max-w-full font-bold break-all">@{username}</p>
          </div>
          {!qrOnly && (
            <Button size="profile" onClick={() => setSending(true)}>
              {t.direct.share.direct}
            </Button>
          )}
          {!qrOnly && (
            <Button size="profile" variant="secondary" onClick={copy}>
              {t.profile.copy}
            </Button>
          )}
          {!qrOnly && canShare && (
            <Button
              size="profile"
              variant="secondary"
              // Агар корбар равзанаи системаро бандад, ин хато нест.
              onClick={() => navigator.share({ url }).catch(() => {})}
            >
              {t.profile.shareLink}
            </Button>
          )}
          {matrix && (
            <Button
              size="profile"
              variant="secondary"
              onClick={() => download(matrix, username)}
            >
              {t.profile.download}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
