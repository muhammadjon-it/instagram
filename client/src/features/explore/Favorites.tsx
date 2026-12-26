"use client";

import { AccountPicker } from "@/features/interactions/AccountPicker";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { useFavorites, useSetFavorite } from "./api";

// Рӯйхат танҳо ба соҳибаш маълум аст (012-AC10). Дар Settings ва дар лентаи Favorites.
export const Favorites = () => (
  <AccountPicker
    words={useT().explore.favorites}
    useList={useFavorites}
    useSet={useSetFavorite}
  />
);

export function FavoritesDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={t.explore.variants.favorites}
        className="md:w-[440px]"
      >
        <div className="p-4">
          <Favorites />
        </div>
      </DialogContent>
    </Dialog>
  );
}
