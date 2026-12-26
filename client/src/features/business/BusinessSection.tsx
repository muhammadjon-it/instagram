"use client";

import { ChevronRight } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { FormError } from "@/features/auth/FormError";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Select } from "@/shared/ui/select";
import { Skeleton } from "@/shared/ui/skeleton";
import { showToast } from "@/shared/ui/toast";
import {
  useBusiness,
  useSaveBusiness,
  type Business,
  type Category,
} from "./api";
import { FIELDS, toBody, toContact, wrongFields } from "./contact";
import { ContactFields } from "./ContactFields";
import { ReplySettings } from "@/features/direct/ReplySettings";
import { UpgradeDialog } from "./UpgradeDialog";

// Settings → «Навъ ва абзорҳои аккаунт» (R-019).
export function BusinessSection() {
  const t = useT();
  const { data, error, isFetching, refetch } = useBusiness();
  const [upgrading, setUpgrading] = useState(false);
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-20" />
        <Skeleton className="h-11" />
      </div>
    );
  const active = data.accountType === "BUSINESS";
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl bg-surface p-4">
        <p className="font-semibold">
          {active ? t.business.business : t.business.personal}
        </p>
        <p className="mt-1 text-sm text-ink/75">
          {active ? t.business.businessHint : t.business.personalHint}
        </p>
      </div>
      {active ? (
        <>
          <Active business={data} />
          <ReplySettings />
        </>
      ) : (
        <Button size="profile" onClick={() => setUpgrading(true)}>
          {t.business.switch}
        </Button>
      )}
      {upgrading && (
        <UpgradeDialog business={data} onClose={() => setUpgrading(false)} />
      )}
    </div>
  );
}

function Active({ business }: { business: Business }) {
  const t = useT();
  const id = useId();
  const save = useSaveBusiness();
  const leave = useSaveBusiness();
  const [category, setCategory] = useState(business.category);
  const [contact, setContact] = useState(() => toContact(business));
  const [checked, setChecked] = useState(false);
  const [asking, setAsking] = useState(false);
  const wrong = checked ? wrongFields(contact) : [];

  function submit(event?: FormEvent) {
    event?.preventDefault();
    setChecked(true);
    if (save.isPending || wrongFields(contact).length) return;
    save.mutate(
      { method: "PATCH", body: { category, ...toBody(contact) } },
      {
        onSuccess(saved) {
          setContact(toContact(saved));
          showToast(t.business.saved);
        },
      },
    );
  }
  return (
    <>
      <SafeLink
        href="/business"
        className="flex min-h-13 items-center justify-between gap-3 rounded-xl border border-line px-4 hover:bg-surface"
      >
        {t.business.dashboard}
        <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
      </SafeLink>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-2">
          <label htmlFor={id} className="text-sm font-semibold">
            {t.business.category}
          </label>
          <Select
            id={id}
            value={category ?? ""}
            onChange={(event) => setCategory(event.target.value as Category)}
          >
            {Object.entries(t.business.categories).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <ContactFields
          contact={contact}
          wrong={FIELDS.filter(
            (field) =>
              wrong.includes(field) || save.error?.fieldErrors?.[field],
          )}
          onChange={setContact}
        />
        <FormError
          error={save.error}
          pending={save.isPending}
          onRetry={submit}
        />
        <Button type="submit" size="profile" pending={save.isPending}>
          {t.business.save}
        </Button>
      </form>
      <Button
        size="profile"
        variant="outline"
        className="self-start"
        onClick={() => setAsking(true)}
      >
        {t.business.back}
      </Button>
      {asking && (
        <ConfirmDialog
          title={t.business.backTitle}
          text={t.business.backHint}
          action={t.business.back}
          pending={leave.isPending}
          onConfirm={() =>
            leave.mutate(
              { method: "DELETE" },
              { onError: (error) => showToast(errorText(t, error), "error") },
            )
          }
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}
