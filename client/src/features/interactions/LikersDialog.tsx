"use client";

import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { SafeLink } from "@/shared/ui/SafeLink";
import { useLikers } from "./api";
import { RowsSkeleton } from "./RowsSkeleton";

export function LikersDialog({
  postId,
  onClose,
}: {
  postId: string;
  onClose: () => void;
}) {
  const t = useT();
  const query = useLikers(postId);
  const accounts = query.data?.pages.flatMap((page) => page.accounts);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.interactions.likers} className={SMALL_DIALOG}>
        <div className="h-[50dvh] overflow-y-auto py-2 md:h-[min(360px,90dvh-60px)]">
          {accounts ? (
            <ul>
              {accounts.map((account) => (
                <li key={account.id}>
                  <SafeLink
                    href={`/${account.username}`}
                    onNavigate={onClose}
                    className="flex min-h-15 items-center gap-3 px-4 py-2 hover:bg-surface"
                  >
                    <Avatar
                      name={account.username}
                      mediaId={account.avatarMediaId}
                    />
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-semibold">
                        {account.username}
                      </span>
                      <span className="block truncate text-muted">
                        {account.displayName}
                      </span>
                    </span>
                  </SafeLink>
                </li>
              ))}
            </ul>
          ) : query.error ? (
            <LoadError
              error={query.error}
              pending={query.isFetching}
              onRetry={() => query.refetch()}
            />
          ) : (
            <RowsSkeleton />
          )}
          <LoadMore query={query} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
