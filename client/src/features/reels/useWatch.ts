import { useCallback, useEffect, useRef } from "react";
import { api } from "@/shared/api/client";

const EVERY = 5000;
const STEP = 1.5; // сония: ҷаҳиши калонтар гузаронидани вақт аст, на тамошо

type View = { id: Promise<string | null>; ms: number; sent: number };

// Барои Reel ва пости як видео (R-023). Як оғози навозиш = як тамошо, такрор низ (010-AC33). Вақти дидашуда гоҳ-гоҳ ба сервер меравад.
export function useWatch(reelId: string, enabled: boolean) {
  const view = useRef<View | null>(null);
  const last = useRef(0);
  const send = useCallback(() => {
    const current = view.current;
    if (!current || current.ms === current.sent) return;
    const watchedMs = Math.round((current.sent = current.ms));
    current.id
      .then(
        (id) =>
          id &&
          api(`/reels/views/${id}`, {
            method: "PATCH",
            body: { watchedMs },
            keepalive: true,
          }),
      )
      // Омор ба тамошо халал намерасонад.
      .catch(() => {});
  }, []);
  const finish = useCallback(() => {
    send();
    view.current = null;
  }, [send]);
  useEffect(() => {
    window.addEventListener("pagehide", send);
    return () => {
      window.removeEventListener("pagehide", send);
      finish();
    };
  }, [send, finish]);
  return {
    start(at: number) {
      last.current = at;
      if (!enabled || view.current) return;
      const id = api<{ viewId: string | null }>(`/reels/${reelId}/views`, {
        method: "POST",
        keepalive: true,
      }).then(({ viewId }) => viewId);
      id.catch(() => {});
      view.current = { id, ms: 0, sent: 0 };
    },
    tick(at: number) {
      const step = at - last.current;
      last.current = at;
      const current = view.current;
      if (!current || step <= 0 || step > STEP) return;
      current.ms += step * 1000;
      if (current.ms - current.sent > EVERY) send();
    },
    seek(at: number) {
      last.current = at;
    },
    send,
    finish,
  };
}
