"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { SMALL_DIALOG } from "./ConfirmDialog";
import { qrMatrix } from "./qr";

// Ҳошияи сафеди 4 нуқта лозим аст, вагарна телефон кодро намешиносад.
const BORDER = 4;

function download(matrix: boolean[][], name: string) {
  const scale = 16;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = (matrix.length + BORDER * 2) * scale;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000";
  matrix.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark)
        context.fillRect(
          (x + BORDER) * scale,
          (y + BORDER) * scale,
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
  username,
  onClose,
}: {
  username: string;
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
  const side = (matrix?.length ?? 0) + BORDER * 2;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.profile.share} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-3 p-5">
          <div className="mx-auto mb-2 flex w-full max-w-72 flex-col items-center gap-3 rounded-[28px] bg-white p-5 text-[#0c1014] ring-1 ring-line">
            {matrix && (
              <svg
                role="img"
                aria-label={t.profile.qr(username)}
                viewBox={`0 0 ${side} ${side}`}
                shapeRendering="crispEdges"
                className="w-full"
              >
                <path
                  d={matrix
                    .flatMap((row, y) =>
                      row.map((dark, x) =>
                        dark ? `M${x + BORDER} ${y + BORDER}h1v1h-1z` : "",
                      ),
                    )
                    .join("")}
                />
              </svg>
            )}
            <p className="max-w-full font-bold break-all">@{username}</p>
          </div>
          <Button size="profile" onClick={copy}>
            {t.profile.copy}
          </Button>
          {canShare && (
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
