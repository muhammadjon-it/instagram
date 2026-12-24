"use client";

import { useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { buttonVariants } from "@/shared/ui/button";
import { PasswordForm } from "./PasswordForm";
import { post } from "./useSettings";

// Архиви ZIP. Сервер онро ҳангоми боргирӣ месозад, пайванд 10 дақиқа кор мекунад.
export function DataSection() {
  const t = useT();
  const [parts, setParts] = useState(0);
  return (
    <div className="flex flex-col gap-4">
      <p>{t.settings.data.hint}</p>
      <p className="text-sm text-muted">{t.settings.data.not}</p>
      {parts ? (
        <>
          <p role="status">{t.settings.data.ready}</p>
          <ul className="flex flex-col items-start gap-2">
            {Array.from({ length: parts }, (_, i) => (
              <li key={i}>
                <a
                  href={`/api/settings/export/${i + 1}`}
                  download
                  className={buttonVariants({ size: "profile" })}
                >
                  {parts === 1
                    ? t.settings.data.download
                    : t.settings.data.part(i + 1, parts)}
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <PasswordForm
          action={t.settings.data.ask}
          run={(password) =>
            post<{ parts: number }>("/settings/export", { password })
          }
          onDone={(result) => setParts(result.parts)}
        />
      )}
    </div>
  );
}
