"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { useReplies } from "./quickReplies";

// Баъди «/» рӯйхат мебарояд. Интихоб танҳо матнро мегузорад, фиристодан бо худи соҳиб аст (R-175).
export function ReplyPicker({
  text,
  onPick,
}: {
  text: string;
  onPick: (body: string) => void;
}) {
  const words = useT().chatCards;
  const asked = /^\/(\S*)$/.exec(text)?.[1].toLowerCase();
  const { data } = useReplies(asked !== undefined);
  if (asked === undefined || !data) return null;
  const found = data.replies.filter((one) => one.shortcut.startsWith(asked));
  return (
    <ul
      aria-label={words.replies}
      className="mb-2 max-h-56 overflow-y-auto rounded-2xl border border-line bg-popover py-1 text-sm shadow-lg"
    >
      {found.length === 0 && (
        <li className="px-4 py-2 text-muted">{words.noReplies}</li>
      )}
      {found.map((one) => (
        <li key={one.id}>
          <button
            type="button"
            onClick={() => onPick(one.body)}
            className="flex min-h-11 w-full items-center gap-3 px-4 text-left -outline-offset-2 hover:bg-surface"
          >
            <span className="shrink-0 font-semibold">/{one.shortcut}</span>
            <span className="min-w-0 truncate text-muted">{one.body}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
