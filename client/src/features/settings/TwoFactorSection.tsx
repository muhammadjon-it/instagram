"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { ApiError } from "@/shared/api/client";
import { FormError } from "@/features/auth/FormError";
import { LoadError } from "@/features/profile/LoadError";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { showToast } from "@/shared/ui/toast";
import { BackupCodes } from "./BackupCodes";
import { ChoiceGroup } from "./ChoiceGroup";
import { PasswordForm } from "./PasswordForm";
import { TwoFactorSetup, type Setup } from "./TwoFactorSetup";
import { post, SECURITY_KEY, useSecurity, type Method } from "./useSettings";

type Step =
  | { name: "view" }
  | { name: "start"; method: Method }
  | { name: "setup"; setup: Setup }
  | { name: "off" }
  | { name: "renew" }
  | { name: "codes"; codes: string[] };

// 2FA: ҳолат → парол → рамз → 8 рамзи эҳтиётӣ (R-020, R-029).
export function TwoFactorSection() {
  const t = useT();
  const text = t.settings.twoFactor;
  const client = useQueryClient();
  const { data, error, isFetching, refetch } = useSecurity();
  const [step, setStep] = useState<Step>({ name: "view" });
  const [method, setMethod] = useState<Method | null>(null);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const go = (next: Step) => {
    setFailure(null);
    setStep(next);
  };
  const view = () => go({ name: "view" });
  const reload = () => client.invalidateQueries({ queryKey: SECURITY_KEY });

  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-28" />
      </div>
    );

  const { twoFactor, totpAvailable } = data;
  if (step.name === "codes")
    return <BackupCodes codes={step.codes} onDone={view} />;
  if (step.name === "setup")
    return (
      <TwoFactorSetup
        setup={step.setup}
        onDone={(codes) => {
          reload();
          go({ name: "codes", codes });
        }}
        onBack={(reason) => {
          setStep({ name: "view" });
          setFailure(reason ?? null);
        }}
      />
    );
  if (step.name === "start")
    return (
      <div className="flex flex-col gap-4">
        <p>{text.passwordHint(text.methods[step.method])}</p>
        <PasswordForm
          action={text.next}
          run={(password) =>
            post<Setup>("/security/two-factor", {
              password,
              method: step.method,
            })
          }
          onDone={(setup) => go({ name: "setup", setup })}
          onCancel={view}
        />
      </div>
    );
  if (step.name === "off")
    return (
      <div className="flex flex-col gap-4">
        <p>{text.offHint}</p>
        <PasswordForm
          action={text.turnOff}
          danger
          run={(password) => post("/security/two-factor/disable", { password })}
          onDone={() => {
            reload();
            showToast(text.turnedOff);
            view();
          }}
          onCancel={view}
        />
      </div>
    );
  if (step.name === "renew")
    return (
      <div className="flex flex-col gap-4">
        <p>{text.renewHint}</p>
        <PasswordForm
          action={text.renew}
          run={(password) =>
            post<{ backupCodes: string[] }>(
              "/security/two-factor/backup-codes",
              { password },
            )
          }
          onDone={({ backupCodes }) => {
            reload();
            go({ name: "codes", codes: backupCodes });
          }}
          onCancel={view}
        />
      </div>
    );

  if (twoFactor) {
    const other: Method = twoFactor.method === "EMAIL" ? "TOTP" : "EMAIL";
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-line p-4">
          <p className="font-semibold">
            {text.on(text.methods[twoFactor.method])}
          </p>
          <p className="mt-1 text-sm text-muted">
            {text.left(twoFactor.backupCodesLeft)}
          </p>
        </div>
        <FormError error={failure} pending={false} onRetry={view} />
        <div className="flex flex-wrap gap-2">
          {(other === "EMAIL" || totpAvailable) && (
            <Button
              size="profile"
              variant="secondary"
              onClick={() => go({ name: "start", method: other })}
            >
              {text.change(text.methods[other])}
            </Button>
          )}
          <Button
            size="profile"
            variant="secondary"
            onClick={() => go({ name: "renew" })}
          >
            {text.renew}
          </Button>
          <Button
            size="profile"
            variant="outline"
            className="text-danger-ink"
            onClick={() => go({ name: "off" })}
          >
            {text.turnOff}
          </Button>
        </div>
      </div>
    );
  }
  const options: Method[] = totpAvailable ? ["TOTP", "EMAIL"] : ["EMAIL"];
  return (
    <div className="flex flex-col gap-5">
      <p className="text-muted">{text.intro}</p>
      <ChoiceGroup
        legend={text.method}
        value={method}
        options={options.map((value) => ({
          value,
          label: text.methods[value],
          hint: text.hints[value],
        }))}
        onChange={setMethod}
      />
      {!totpAvailable && (
        <p className="text-sm text-muted">{text.unavailable}</p>
      )}
      <FormError error={failure} pending={false} onRetry={view} />
      <Button
        size="profile"
        className="self-start"
        disabled={!method}
        onClick={() => method && go({ name: "start", method })}
      >
        {text.turnOn}
      </Button>
    </div>
  );
}
