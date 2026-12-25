"use client";

import { Ban, LockKeyhole } from "lucide-react";
import { useEffect } from "react";
import { Highlights } from "@/features/stories/Highlights";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import { LoadError } from "./LoadError";
import { ProfileHeader } from "./ProfileHeader";
import { Empty, GridSkeleton, ProfileTabs } from "./ProfileTabs";
import { useProfile } from "./useProfile";

export function ProfileScreen({ username }: { username: string }) {
  const t = useT();
  const { data: profile, error, isFetching, refetch } = useProfile(username);
  const { id, isOwner, business } = profile ?? {};
  const visited = Boolean(business) && !isOwner;
  // Ҳар кушодани профили Business як дидан аст (R-126). Хато саҳифаро халал намерасонад.
  useEffect(() => {
    if (visited)
      api(`/profiles/${id}/views`, { method: "POST" }).catch(() => {});
  }, [visited, id]);
  // Баъди Block аз тарафи соҳиб нусхаи пештара дар хотира набояд намоён монад.
  if (error?.status === 404) return <ProfileNotFound />;
  if (!profile)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <ProfileSkeleton />
    );
  return (
    <>
      <ProfileHeader profile={profile} />
      {profile.restriction.blocked ? (
        <Notice>
          <Empty icon={Ban} title={t.profile.blockedTitle}>
            {t.profile.blockedHint}
          </Empty>
        </Notice>
      ) : profile.canView ? (
        <>
          <Highlights accountId={profile.id} isOwner={profile.isOwner} />
          <ProfileTabs profile={profile} />
        </>
      ) : (
        <Notice>
          <Empty icon={LockKeyhole} title={t.profile.privateTitle}>
            {profile.followStatus === "PENDING"
              ? t.profile.privatePending
              : t.profile.privateHint}
          </Empty>
        </Notice>
      )}
    </>
  );
}

const Notice = ({ children }: { children: React.ReactNode }) => (
  <div className="border-t border-line">{children}</div>
);

function ProfileNotFound() {
  const t = useT();
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">{t.profile.notFound}</h1>
      <p className="text-muted">{t.profile.notFoundHint}</p>
      <Button asChild variant="secondary" size="profile" className="mt-4">
        <SafeLink href="/">{t.profile.home}</SafeLink>
      </Button>
    </div>
  );
}

export function ProfileSkeleton() {
  const t = useT();
  return (
    <div role="status" aria-label={t.profile.loading}>
      <div className="mx-auto flex max-w-[680px] items-center gap-5 px-4 pt-4 md:gap-7 md:pt-9">
        <Skeleton className="size-19.25 shrink-0 rounded-full md:size-37.5" />
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-full max-w-64" />
        </div>
      </div>
      <div className="mx-auto flex max-w-[680px] gap-2 px-4 pt-4 pb-6">
        <Skeleton className="h-11 flex-1 rounded-xl" />
        <Skeleton className="h-11 flex-1 rounded-xl" />
      </div>
      <div className="h-12 border-b border-line" />
      <GridSkeleton />
    </div>
  );
}
