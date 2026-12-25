"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { SMALL_DIALOG } from "./ConfirmDialog";
import { Toggle } from "./Toggle";
import { useRestrict, type Profile } from "./useProfile";

export function MuteDialog({
  profile: { id, restriction },
  onClose,
}: {
  profile: Profile;
  onClose: () => void;
}) {
  const t = useT();
  const save = useRestrict();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.profile.mute} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-1 p-5">
          <Toggle
            label={t.profile.mutePosts}
            checked={restriction.mutedPosts}
            disabled={save.isPending}
            onChange={(mutedPosts) => save.mutate({ id, mutedPosts })}
          />
          <Toggle
            label={t.profile.muteStories}
            checked={restriction.mutedStories}
            disabled={save.isPending}
            onChange={(mutedStories) => save.mutate({ id, mutedStories })}
          />
          <p className="pt-2 text-sm text-muted">{t.profile.muteHint}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
