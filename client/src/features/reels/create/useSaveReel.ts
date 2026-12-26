import { useQueryClient } from "@tanstack/react-query";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";
import { saveReel } from "./saveReel";

export function useSaveReel() {
  const t = useT();
  const client = useQueryClient();
  return (mode: "publish" | "draft") =>
    saveReel(client, mode, () => showToast(t.reels.create.draftSaved));
}
