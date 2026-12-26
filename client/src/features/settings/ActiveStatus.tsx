"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoadError } from "@/features/profile/LoadError";
import { Toggle } from "@/features/profile/Toggle";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";
import { showToast } from "@/shared/ui/toast";

const KEY = ["settings"];
type Status = { activeStatus: boolean };

// Active Status (005-AC33, 009-AC31): хомӯш бошад, ҳолат аз ҳарду тараф пинҳон аст.
export function ActiveStatus() {
  const t = useT();
  const client = useQueryClient();
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: KEY,
    queryFn: () => api<Status>("/settings"),
    staleTime: 0,
  });
  const show = (activeStatus: boolean) =>
    client.setQueryData<Status>(KEY, (old) => old && { ...old, activeStatus });
  const save = useMutation({
    mutationFn: (activeStatus: boolean) =>
      api("/settings", { method: "PATCH", body: { activeStatus } }),
    scope: { id: "settings" },
    onMutate: show,
    onError(failure) {
      client.invalidateQueries({ queryKey: KEY });
      showToast(errorText(t, failure), "error");
    },
  });
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <Skeleton className="h-20" />
    );
  return (
    <div className="flex flex-col gap-2">
      <Toggle
        label={t.settings.activeStatus}
        checked={data.activeStatus}
        onChange={(on) => save.mutate(on)}
      />
      <p className="text-sm text-muted">{t.settings.activeStatusHint}</p>
    </div>
  );
}
