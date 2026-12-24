"use client";

import { useMe } from "@/features/auth/session";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";

// Танҳо як бор: сервер рамзҳоро ҳамчун hash нигоҳ медорад ва дигар нишон дода наметавонад.
export function BackupCodes({
  codes,
  onDone,
}: {
  codes: string[];
  onDone: () => void;
}) {
  const t = useT();
  const text = t.settings.twoFactor;
  const { username } = useMe();
  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      showToast(text.copied);
    } catch {
      showToast(text.copyFailed, "error");
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([`Instagram @${username}\r\n\r\n${codes.join("\r\n")}\r\n`], {
        type: "text/plain",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `instagram-${username}-backup-codes.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="flex flex-col gap-4">
      <h3 className="font-semibold">{text.codesTitle}</h3>
      <p className="text-sm">{text.codesHint}</p>
      <ul
        aria-label={text.codesTitle}
        className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-4 text-center font-mono text-lg"
      >
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button size="profile" variant="secondary" onClick={copy}>
          {text.copy}
        </Button>
        <Button size="profile" variant="secondary" onClick={download}>
          {text.download}
        </Button>
        <Button size="profile" onClick={onDone}>
          {text.done}
        </Button>
      </div>
    </div>
  );
}
