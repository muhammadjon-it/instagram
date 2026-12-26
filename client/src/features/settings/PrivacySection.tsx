"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { LoadError } from "@/features/profile/LoadError";
import { PeopleDialog } from "@/features/profile/PeopleDialog";
import { PrivacyToggle } from "@/features/profile/PrivacyToggle";
import { useProfile } from "@/features/profile/useProfile";
import { ActiveStatus } from "./ActiveStatus";
import { TagSettings } from "./TagSettings";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";

// Ҳамон калид ва рӯйхати 003 (R-124).
export function PrivacySection() {
  const t = useT();
  const { username } = useMe();
  const { data: profile, error, isFetching, refetch } = useProfile(username);
  const [blocked, setBlocked] = useState(false);
  if (!profile)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-20" />
        <Skeleton className="h-13" />
      </div>
    );
  return (
    <div className="flex flex-col gap-6">
      <PrivacyToggle profile={profile} />
      <ActiveStatus />
      <TagSettings />
      <button
        type="button"
        onClick={() => setBlocked(true)}
        className="flex min-h-13 items-center justify-between gap-3 rounded-xl border border-line px-4 text-left hover:bg-surface"
      >
        {t.profile.blockedAccounts}
        <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
      </button>
      {blocked && (
        <PeopleDialog
          kind="blocked"
          profile={profile}
          onClose={() => setBlocked(false)}
        />
      )}
    </div>
  );
}
