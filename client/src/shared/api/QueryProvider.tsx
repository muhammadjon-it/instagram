"use client";

import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { ApiError } from "./client";

declare module "@tanstack/react-query" {
  interface Register {
    defaultError: ApiError;
  }
}

// Сессия тамом шуд: аз ҳар саҳифа ба вуруд. Пароли нодуруст рамзи дигар дорад.
const onError = (error: ApiError) => {
  if (error.code === "UNAUTHENTICATED") window.location.replace("/login");
};

const createClient = () =>
  new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        // Хатои 4xx аз такрор дигар намешавад, танҳо қатъи алоқа ва хатои сервер такрор мешаванд.
        retry: (count, error) =>
          count < 2 && (error.status === 0 || error.status >= 500),
      },
      // Бе ин дархости офлайн хомӯш интизор мемонад ва хато намедиҳад.
      mutations: { networkMode: "always" },
    },
  });

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
