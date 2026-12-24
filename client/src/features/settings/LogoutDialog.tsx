"use client";

import { FormError } from "@/features/auth/FormError";
import { useLogout, useMe } from "@/features/auth/session";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";

export function LogoutDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { username } = useMe();
  const logout = useLogout();
  const busy = logout.isPending || logout.isSuccess;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.auth.logout} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-3 p-5">
          <FormError
            error={logout.error}
            pending={busy}
            onRetry={() => logout.variables && logout.mutate(logout.variables)}
          />
          <Button
            size="profile"
            className="h-auto min-h-11 py-2 whitespace-normal"
            disabled={busy}
            onClick={() => logout.mutate({ all: false })}
          >
            {t.settings.more.logoutOne(username)}
          </Button>
          <Button
            size="profile"
            variant="secondary"
            className="h-auto min-h-11 py-2 whitespace-normal"
            disabled={busy}
            onClick={() => logout.mutate({ all: true })}
          >
            {t.settings.more.logoutAll}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
