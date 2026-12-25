"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { api } from "@/shared/api/client";
import {
  ACCOUNT_CHANNEL,
  isLeaving,
  SESSION_KEY,
  type Session,
} from "./session";

// Сессияро аз сервер мегирад ва ҳангоми гузариш ба саҳифаи дигар аз нав месанҷад.
// Агар он тамом шуда бошад, QueryProvider саҳифаи вурудро мекушояд.
export function SessionProvider({
  session,
  children,
}: {
  session: Session;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const checked = useRef(pathname);
  // initialDataUpdatedAt 0: браузер худаш ҳам мепурсад, то муҳлати cookie дароз шавад.
  const { data } = useQuery({
    queryKey: SESSION_KEY,
    queryFn: () => api<Session>("/auth/me"),
    initialData: session,
    initialDataUpdatedAt: 0,
  });

  // Дар варақаи дигар ҳисоб иваз шуд: маълумоти ҳисоби пешина набояд намоён монад.
  const changed = data.account.id !== session.account.id;
  useEffect(() => {
    // Худи ҳамин варақа аллакай ба саҳифаи нав меравад.
    const reload = () => {
      if (!isLeaving()) window.location.replace("/");
    };
    if (changed) reload();
    const channel = new BroadcastChannel(ACCOUNT_CHANNEL);
    channel.onmessage = reload;
    return () => channel.close();
  }, [changed]);

  useEffect(() => {
    if (checked.current === pathname) return;
    checked.current = pathname;
    queryClient.invalidateQueries({ queryKey: SESSION_KEY });
  }, [pathname, queryClient]);

  // Тугмаи «Бозгашт» метавонад саҳифаи пештараро аз хотира барорад.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  return changed ? null : children;
}
