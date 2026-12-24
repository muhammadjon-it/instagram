"use client";

import { useState } from "react";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { showToast } from "@/shared/ui/toast";

// Буфер танҳо дар localhost ва HTTPS ҳаст. Агар браузер иҷозат надиҳад, пайванд барои нусхаи дастӣ меояд.
export function useCopyLink(postId: string) {
  const t = useT();
  const [link, setLink] = useState<string | null>(null);
  async function copy() {
    const url = `${location.origin}/p/${postId}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.interactions.copied);
    } catch {
      setLink(url);
    }
  }
  const dialog = link && (
    <Dialog open onOpenChange={(open) => !open && setLink(null)}>
      <DialogContent title={t.interactions.copyByHand} className={SMALL_DIALOG}>
        <div className="p-5">
          <Input
            readOnly
            autoFocus
            aria-label={t.interactions.copyLink}
            value={link}
            onFocus={(event) => event.target.select()}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
  return { copy, dialog };
}
