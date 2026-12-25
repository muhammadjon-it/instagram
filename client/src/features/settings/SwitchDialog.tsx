"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { LoginFlow } from "@/features/auth/LoginFlow";
import { SignupForm } from "@/features/auth/SignupForm";
import { useSwitchAccount } from "@/features/auth/session";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Skeleton } from "@/shared/ui/skeleton";
import { showToast } from "@/shared/ui/toast";
import { accountsQuery, type SavedAccount } from "./useSettings";

const LIMIT = 5; // ҳамон ҳад дар server/src/services/accountList.js

// Ҳисобҳои ҳамин браузер. Иваз бе парол, агар сессияи он зинда бошад (R-032).
export function SwitchDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const text = t.settings.more;
  const { data, error, isFetching, refetch } = useQuery(accountsQuery);
  const change = useSwitchAccount();
  // null: рӯйхат. Матн: формаи вуруд, метавонад бо номи тайёр.
  const [login, setLogin] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const busy = change.isPending || change.isSuccess;
  function choose({ id, username, active }: SavedAccount) {
    if (!active) return setLogin(username);
    change.mutate(id, {
      onError(failure) {
        if (failure.code === "ACCOUNT_SIGNED_OUT") setLogin(username);
        showToast(errorText(t, failure), "error");
      },
    });
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={text.switch} className={SMALL_DIALOG}>
        {creating ? (
          <div className="p-5">
            <SignupForm onLogin={() => setCreating(false)} />
          </div>
        ) : login !== null ? (
          <div className="p-5">
            <LoginFlow
              add
              username={login}
              onSignup={() => setCreating(true)}
            />
          </div>
        ) : !data ? (
          error ? (
            <LoadError
              error={error}
              pending={isFetching}
              onRetry={() => refetch()}
            />
          ) : (
            <div className="flex flex-col gap-3 p-5">
              <Skeleton className="h-13" />
              <Skeleton className="h-13" />
            </div>
          )
        ) : (
          <div className="flex flex-col gap-3 p-3">
            <ul>
              {data.accounts.map((account) => (
                <li key={account.id}>
                  <button
                    type="button"
                    aria-current={account.current ? "true" : undefined}
                    disabled={account.current || busy}
                    onClick={() => choose(account)}
                    className="flex min-h-15 w-full items-center gap-3 rounded-xl px-3 py-2 text-left enabled:hover:bg-surface"
                  >
                    <Avatar
                      name={account.username}
                      mediaId={account.avatarMediaId}
                    />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block truncate font-semibold">
                        {account.username}
                      </span>
                      {!account.active && (
                        <span className="block text-muted">
                          {text.signedOut}
                        </span>
                      )}
                    </span>
                    {account.current && (
                      <Check
                        role="img"
                        aria-label={text.current}
                        className="size-5 shrink-0"
                      />
                    )}
                  </button>
                </li>
              ))}
            </ul>
            {data.accounts.length >= LIMIT ? (
              <p className="px-3 pb-2 text-sm text-muted">
                {t.errors.accountLimit}
              </p>
            ) : (
              <Button
                size="profile"
                variant="secondary"
                disabled={busy}
                onClick={() => setLogin("")}
              >
                <Plus className="size-5" aria-hidden="true" />
                {t.auth.login.addTitle}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
