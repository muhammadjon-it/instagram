"use client";

import { AccountPicker } from "@/features/interactions/AccountPicker";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { useCloseFriends, useSetCloseFriend } from "./api";

// Рӯйхат танҳо ба соҳибаш маълум аст (008-AC37). Дар Settings ва аз дохили сохтани Story.
export const CloseFriends = () => (
  <AccountPicker
    words={useT().stories.friends}
    useList={useCloseFriends}
    useSet={useSetCloseFriend}
  />
);

export function CloseFriendsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.stories.closeFriends} className="md:w-[440px]">
        <div className="p-4">
          <CloseFriends />
        </div>
      </DialogContent>
    </Dialog>
  );
}
