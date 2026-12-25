"use client";

import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { useCopyLink } from "./copyLink";

// Фиристодан дар Direct баъди 009: сервер ҳоло рӯйхати чатҳо ва сохтани чатро надорад.
export function ShareDialog({
  postId,
  onClose,
}: {
  postId: string;
  onClose: () => void;
}) {
  const t = useT();
  const link = useCopyLink(`/p/${postId}`);
  const url = `${location.origin}/p/${postId}`;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.posts.share} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-3 p-5">
          <Input
            readOnly
            aria-label={t.interactions.copyLink}
            value={url}
            onFocus={(event) => event.target.select()}
          />
          <Button size="profile" onClick={link.copy}>
            {t.interactions.copyLink}
          </Button>
          {"share" in navigator && (
            <Button
              size="profile"
              variant="secondary"
              // Бастани равзанаи система хато нест.
              onClick={() => navigator.share({ url }).catch(() => {})}
            >
              {t.posts.shareApps}
            </Button>
          )}
        </div>
        {link.dialog}
      </DialogContent>
    </Dialog>
  );
}
