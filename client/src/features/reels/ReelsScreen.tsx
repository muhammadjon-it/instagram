"use client";

import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TABS, type Reel, type Tab } from "./api";
import { ReelsPlayer } from "./ReelsPlayer";
import { useReels } from "./store";

const idIn = (pathname: string) =>
  decodeURIComponent(/^\/reels\/([^/]+)/.exec(pathname)?.[1] ?? "") || null;

// Дар компютер табҳо нестанд: ?tab=following ё ?tab=friends.
const asked = (): Tab => {
  const name = new URLSearchParams(globalThis.location?.search).get("tab");
  return TABS.find((tab) => tab === name) ?? "for-you";
};

// /reels рӯйхати навро меорад, /reels/<id> аз ҳамон Reel сар мешавад (010-AC9).
// Ҳангоми варақ задан суроға иваз мешавад, пас «Бозгашт» ва reload ба ҳамон Reel меоранд.
export function ReelsScreen() {
  const client = useQueryClient();
  const pathname = usePathname();
  const begin = (path: string) => {
    const start = idIn(path);
    const { tab } = useReels.getState();
    const listed =
      start !== null &&
      client
        .getQueryData<InfiniteData<{ reels: Reel[] }>>(["reels", tab])
        ?.pages.some((page) => page.reels.some(({ id }) => id === start));
    if (listed) return { start, single: false, tab };
    client.removeQueries({ queryKey: ["reels"] });
    return { start, single: start !== null, tab: asked() };
  };
  const [run, setRun] = useState(() => ({ key: 0, ...begin(pathname) }));
  // Он чи мо худамон ба суроға навиштем. usePathname аз он каме дертар нав мешавад.
  const written = useRef(pathname);
  useEffect(() => {
    const now = window.location.pathname;
    if (now === written.current || !/^\/reels(\/|$)/.test(now)) return;
    written.current = now;
    setRun(({ key }) => ({ key: key + 1, ...begin(now) }));
  }, [pathname]);
  const { tab } = run;
  useEffect(() => useReels.setState({ tab }), [tab, run.key]);
  return (
    <ReelsPlayer
      key={run.key}
      tab={run.tab}
      start={run.start}
      single={run.single}
      onTab={(next) => {
        // Бахши нав аз аввал, бе Reel-и пайванд.
        client.removeQueries({ queryKey: ["reels", next] });
        written.current = "/reels";
        window.history.replaceState(null, "", "/reels");
        setRun(({ key }) => ({
          key: key + 1,
          start: null,
          single: false,
          tab: next,
        }));
      }}
      onShow={(id) => {
        written.current = `/reels/${id}`;
        window.history.replaceState(null, "", written.current);
      }}
    />
  );
}
