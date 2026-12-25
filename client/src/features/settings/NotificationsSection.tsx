"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KINDS, type Kind } from "@/features/notifications/useNotifications";
import { LoadError } from "@/features/profile/LoadError";
import { Toggle } from "@/features/profile/Toggle";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";
import { SettingsSkeleton } from "./SettingsSkeleton";

type Muted = { mutedNotifications: Kind[] };
const KEY = ["settings"];

// Навъҳои огоҳинома (005-AC32). Дар база рӯйхати навъҳои хомӯш нигоҳ дошта мешавад.
export function NotificationsSection() {
  const t = useT();
  const client = useQueryClient();
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: KEY,
    queryFn: () => api<Muted>("/settings"),
    staleTime: 0,
  });
  const save = useMutation({
    mutationFn: (mutedNotifications: Kind[]) =>
      api("/settings", { method: "PATCH", body: { mutedNotifications } }),
    // Пахшҳои зуд пайи ҳам мераванд, интихоби охирин мемонад.
    scope: { id: "settings" },
    onError(failure) {
      client.invalidateQueries({ queryKey: KEY });
      showToast(errorText(t, failure), "error");
    },
  });
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <SettingsSkeleton />
    );
  const muted = data.mutedNotifications;
  const change = (kind: Kind, on: boolean) => {
    const next = on ? muted.filter((one) => one !== kind) : [...muted, kind];
    client.setQueryData<Muted>(KEY, (old) => ({
      ...old,
      mutedNotifications: next,
    }));
    save.mutate(next);
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink/75">{t.settings.notificationsHint}</p>
      {KINDS.map((kind) => (
        <Toggle
          key={kind}
          label={t.settings.notificationKinds[kind]}
          checked={!muted.includes(kind)}
          onChange={(on) => change(kind, on)}
        />
      ))}
    </div>
  );
}
