"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { SMALL_DIALOG } from "./ConfirmDialog";
import { PrivacyToggle } from "./PrivacyToggle";
import type { Profile } from "./useProfile";

export function PrivacyDialog({
  profile,
  onClose,
}: {
  profile: Profile;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.profile.privacy} className={SMALL_DIALOG}>
        <div className="p-5">
          <PrivacyToggle profile={profile} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
