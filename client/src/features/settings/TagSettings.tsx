"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFail } from "@/features/interactions/api";
import { Toggle } from "@/features/profile/Toggle";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";
import { ChoiceGroup } from "./ChoiceGroup";

type Policy = "EVERYONE" | "FOLLOWING" | "NOBODY";
type TagRules = { tagPolicy: Policy; tagApproval: boolean };
const KEY = ["settings"];

// Кӣ маро қайд карда метавонад ва тасдиқи дастӣ (R-156).
export function TagSettings() {
  const words = useT().profileExtras;
  const client = useQueryClient();
  const fail = useFail();
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: () => api<TagRules>("/settings"),
    staleTime: 0,
  });
  const save = useMutation<unknown, ApiError, Partial<TagRules>>({
    mutationFn: (body) => api("/settings", { method: "PATCH", body }),
    scope: { id: "settings" },
    onMutate: (change) => {
      client.setQueryData<TagRules>(KEY, (old) => old && { ...old, ...change });
    },
    onError(error) {
      client.invalidateQueries({ queryKey: KEY });
      fail(error);
    },
  });
  if (!data) return <Skeleton className="h-50" />;
  return (
    <section aria-label={words.tags} className="flex flex-col gap-3">
      <ChoiceGroup
        legend={words.tagPolicy}
        value={data.tagPolicy}
        options={(["EVERYONE", "FOLLOWING", "NOBODY"] as const).map(
          (value) => ({ value, label: words.policies[value] }),
        )}
        onChange={(tagPolicy) => save.mutate({ tagPolicy })}
      />
      <Toggle
        label={words.approval}
        checked={data.tagApproval}
        onChange={(tagApproval) => save.mutate({ tagApproval })}
      />
      <p className="text-sm text-muted">{words.approvalHint}</p>
    </section>
  );
}
