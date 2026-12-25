"use client";

import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { months } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { useAbout } from "./api";
import { RowsSkeleton } from "./RowsSkeleton";

export function AboutDialog({
  accountId,
  onClose,
}: {
  accountId: string;
  onClose: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { data, error, isFetching, refetch } = useAbout(accountId);
  const [year, month] = data?.joined.split("-") ?? [];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.interactions.about} className={SMALL_DIALOG}>
        {data ? (
          <div className="flex flex-col items-center gap-1 p-6 text-center">
            <Avatar
              name={data.username}
              mediaId={data.avatarMediaId}
              className="size-20 text-2xl"
            />
            <p className="pt-2 font-semibold break-all">{data.username}</p>
            {data.displayName && <p>{data.displayName}</p>}
            <p className="pt-3 text-sm text-muted">
              {t.interactions.joined}: {months[locale][Number(month) - 1]}{" "}
              {year}
            </p>
          </div>
        ) : error ? (
          <LoadError error={error} pending={isFetching} onRetry={refetch} />
        ) : (
          <RowsSkeleton />
        )}
      </DialogContent>
    </Dialog>
  );
}
