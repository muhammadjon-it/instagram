"use client";

import { useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { ConfirmDialog, SMALL_DIALOG } from "./ConfirmDialog";
import { Toggle } from "./Toggle";
import { useVisibility, type Profile } from "./useProfile";

// Public ⇄ Private. Калид танҳо тасдиқро мекушояд, намоёнӣ баъди розигӣ иваз мешавад (R-130).
export function PrivacyDialog({
  profile,
  onClose,
}: {
  profile: Profile;
  onClose: () => void;
}) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const save = useVisibility(profile.id);
  const isPrivate = profile.visibility === "PRIVATE";
  const isBusiness = profile.accountType === "BUSINESS";
  if (asking)
    return (
      <ConfirmDialog
        title={isPrivate ? t.profile.toPublic : t.profile.toPrivate}
        text={isPrivate ? t.profile.toPublicHint : t.profile.toPrivateHint}
        action={
          isPrivate ? t.profile.toPublicAction : t.profile.toPrivateAction
        }
        pending={save.isPending}
        onConfirm={() =>
          save.mutate(isPrivate ? "PUBLIC" : "PRIVATE", {
            onSuccess: () => setAsking(false),
          })
        }
        onClose={() => setAsking(false)}
      />
    );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.profile.privacy} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-2 p-5">
          <Toggle
            label={t.profile.privateAccount}
            checked={isPrivate}
            disabled={isBusiness}
            onChange={() => setAsking(true)}
          />
          <p className="text-sm text-muted">
            {isBusiness ? t.profile.privacyBusiness : t.profile.privacyHint}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
