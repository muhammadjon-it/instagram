"use client";

import { useState } from "react";
import type { ApiError } from "@/shared/api/client";
import { LoginForm } from "./LoginForm";
import { RestoreForm } from "./RestoreForm";
import type { NextStep } from "./session";
import { TwoFactorForm } from "./TwoFactorForm";

// Ҳамаи қадамҳои вуруд. add: ҳисоби дигар ба рӯйхати ҳамин браузер илова мешавад (R-032).
export function LoginFlow({
  add = false,
  username = "",
  onSignup,
}: {
  add?: boolean;
  username?: string;
  onSignup?: () => void;
}) {
  const [step, setStep] = useState<NextStep | null>(null);
  const [name, setName] = useState(username);
  const [error, setError] = useState<ApiError | null>(null);
  const back = (failure?: ApiError) => {
    setError(failure ?? null);
    setStep(null);
  };
  if (step?.next === "TWO_FACTOR")
    return <TwoFactorForm step={step} onRestore={setStep} onBack={back} />;
  if (step?.next === "RESTORE")
    return <RestoreForm step={step} onBack={back} />;
  return (
    <LoginForm
      add={add}
      username={name}
      error={error}
      onSignup={onSignup}
      onNext={(next, typed) => {
        setName(typed);
        setStep(next);
      }}
    />
  );
}
