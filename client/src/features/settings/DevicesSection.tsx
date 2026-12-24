"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { api } from "@/shared/api/client";
import { formatDateTime } from "@/shared/i18n/dates";
import { errorText } from "@/shared/i18n/errorText";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { showToast } from "@/shared/ui/toast";
import { DEVICES_KEY, useDevices, type Device } from "./useSettings";

const isPhone = ({ system }: Device) =>
  /android|ios|iphone|ipad/i.test(system ?? "");

// Login Activity: дар кадом дастгоҳҳо ҳисоб кушода аст (R-124).
export function DevicesSection() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const client = useQueryClient();
  const { data, error, isFetching, refetch } = useDevices();
  const [asking, setAsking] = useState<Device | null>(null);
  const end = useMutation({
    mutationFn: ({ id }: Device) =>
      api(`/security/sessions/${id}`, { method: "DELETE" }),
    onSuccess() {
      setAsking(null);
      showToast(t.settings.deviceEnded);
    },
    onError: (failure) => showToast(errorText(t, failure), "error"),
    onSettled: () => client.invalidateQueries({ queryKey: DEVICES_KEY }),
  });
  const name = ({ browser, system }: Device) =>
    [browser, system].filter(Boolean).join(" · ") || t.settings.unknownDevice;
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  return (
    <>
      <ul className="flex flex-col gap-3">
        {data.sessions.map((device) => {
          const Icon = isPhone(device) ? Smartphone : Monitor;
          return (
            <li
              key={device.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-4"
            >
              <Icon className="size-6 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{name(device)}</p>
                <p className="text-muted">
                  {t.settings.signedIn(
                    formatDateTime(
                      new Date(device.createdAt),
                      locale,
                      timeZone,
                    ),
                  )}
                </p>
                <p className="text-muted">
                  {t.settings.lastSeen(
                    formatDateTime(
                      new Date(device.lastSeenAt),
                      locale,
                      timeZone,
                    ),
                  )}
                </p>
              </div>
              {device.current ? (
                <span className="text-sm font-semibold">
                  {t.settings.thisDevice}
                </span>
              ) : (
                <Button
                  size="profile"
                  variant="secondary"
                  aria-label={`${t.settings.endDevice}: ${name(device)}`}
                  onClick={() => setAsking(device)}
                >
                  {t.settings.endDevice}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {data.sessions.length === 1 && (
        <p className="mt-6 text-center text-sm text-muted">
          {t.settings.onlyDevice}
        </p>
      )}
      {asking && (
        <ConfirmDialog
          title={t.settings.endDeviceTitle}
          text={name(asking)}
          action={t.settings.endDevice}
          danger
          pending={end.isPending}
          onConfirm={() => end.mutate(asking)}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  );
}
