"use client";

import { Camera } from "lucide-react";
import { useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { useInstants, type Received } from "./api";
import { InstantCamera } from "./InstantCamera";
import { InstantViewer } from "./InstantViewer";

const CELL =
  "flex w-18 flex-col items-center gap-1.5 rounded-xl py-1 text-xs -outline-offset-2";

// Зери Note-ҳо: камера ва Instant-ҳои ҳанӯз надида, барои ҳар дӯст як доира (R-136).
export function InstantTray() {
  const t = useT();
  const { data } = useInstants();
  const [camera, setCamera] = useState(false);
  // Рӯйхат ҳангоми кушодан гирифта мешавад: баъди ҳар дидан сервер онро кӯтоҳ мекунад.
  const [viewing, setViewing] = useState<Received[] | null>(null);
  const authors = new Map<string, Received[]>();
  for (const instant of data?.instants ?? [])
    authors.set(instant.author.id, [
      ...(authors.get(instant.author.id) ?? []),
      instant,
    ]);
  return (
    <section aria-label={t.instants.title} className="shrink-0">
      <ul className="flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
        <li className="shrink-0">
          <button
            type="button"
            aria-label={t.instants.new}
            onClick={() => setCamera(true)}
            className={CELL}
          >
            <span className="flex size-13 items-center justify-center rounded-2xl bg-secondary">
              <Camera className="size-6" aria-hidden="true" />
            </span>
            <span className="w-full truncate text-center text-muted">
              {t.instants.title}
            </span>
          </button>
        </li>
        {[...authors.values()].map((list) => {
          const { author } = list[0];
          return (
            <li key={author.id} className="shrink-0">
              <button
                type="button"
                aria-label={t.instants.count(author.username, list.length)}
                onClick={() => setViewing(list)}
                className={CELL}
              >
                <span className="relative rounded-2xl border-2 border-primary p-0.5">
                  <Avatar
                    name={author.username}
                    mediaId={author.avatarMediaId}
                    className="rounded-xl"
                  />
                  {list.length > 1 && (
                    <span className="absolute -top-2 -right-2 min-w-5 rounded-full bg-badge px-1 text-center text-[11px] leading-5 font-semibold text-white">
                      {list.length}
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-center">
                  {author.username}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {camera && <InstantCamera onClose={() => setCamera(false)} />}
      {viewing && (
        <InstantViewer list={viewing} onClose={() => setViewing(null)} />
      )}
    </section>
  );
}
