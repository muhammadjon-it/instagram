"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { leaveNotice } from "@/features/auth/notice";
import { openPage, useMe } from "@/features/auth/session";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { formatDate } from "@/shared/i18n/dates";
import { errorText } from "@/shared/i18n/errorText";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { PasswordForm } from "./PasswordForm";
import { post } from "./useSettings";

type Ending = { deleteAt: string };

// Хомӯшкунии муваққатӣ ва ҳазф бо мӯҳлати 30 рӯз (R-125).
export function AccountSection() {
  const t = useT();
  const text = t.settings.account;
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const [open, setOpen] = useState<"deactivate" | "delete" | null>(null);
  const [ending, setEnding] = useState<Ending | null>(null);
  const close = () => setOpen(null);
  const remove = useMutation({
    mutationFn: () => post<Ending>("/security/delete/confirm"),
    onSuccess({ deleteAt }) {
      leaveNotice({ kind: "deleted", deleteAt });
      openPage("/login");
    },
    onError(error) {
      if (error.code === "TICKET_EXPIRED") setEnding(null);
      showToast(errorText(t, error), "error");
    },
  });
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{text.deactivate}</h3>
        <p className="text-sm text-muted">{text.deactivateHint}</p>
        {open === "deactivate" ? (
          <PasswordForm
            action={text.deactivate}
            run={(password) => post("/security/deactivate", { password })}
            onDone={() => {
              leaveNotice({ kind: "deactivated" });
              openPage("/login");
            }}
            onCancel={close}
          />
        ) : (
          <Button
            size="profile"
            variant="secondary"
            className="self-start"
            onClick={() => setOpen("deactivate")}
          >
            {text.deactivate}
          </Button>
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{text.delete}</h3>
        <p className="text-sm text-muted">{text.deleteHint}</p>
        {open === "delete" ? (
          <PasswordForm
            action={text.next}
            run={(password) => post<Ending>("/security/delete", { password })}
            onDone={setEnding}
            onCancel={close}
          />
        ) : (
          <Button
            size="profile"
            variant="outline"
            className="self-start text-danger-ink"
            onClick={() => setOpen("delete")}
          >
            {text.delete}
          </Button>
        )}
      </section>
      {ending && (
        <ConfirmDialog
          title={text.deleteTitle}
          text={text.deleteText(
            formatDate(new Date(ending.deleteAt), locale, timeZone),
          )}
          action={text.delete}
          danger
          pending={remove.isPending || remove.isSuccess}
          onConfirm={() => remove.mutate()}
          onClose={() => {
            setEnding(null);
            close();
          }}
        />
      )}
    </div>
  );
}
