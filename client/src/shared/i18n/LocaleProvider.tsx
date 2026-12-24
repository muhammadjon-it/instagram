"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import { LOCALE_COOKIE, type Locale } from "./locale";
import { messages } from "./messages";

type LocaleState = { locale: Locale; setLocale: (locale: Locale) => void };

const YEAR = 60 * 60 * 24 * 365;

function remember(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${YEAR}; samesite=lax`;
  document.documentElement.lang = locale;
}

const createLocaleStore = (initial: Locale) =>
  createStore<LocaleState>((set) => ({
    locale: initial,
    setLocale(locale) {
      remember(locale);
      set({ locale });
    },
  }));

const LocaleContext = createContext<StoreApi<LocaleState> | null>(null);

// Барои ҳар дархост store-и алоҳида: дар сервер забони як корбар ба дигаре намегузарад.
export function LocaleProvider({
  initial,
  children,
}: {
  initial: Locale;
  children: ReactNode;
}) {
  const [store] = useState(() => createLocaleStore(initial));
  return <LocaleContext value={store}>{children}</LocaleContext>;
}

export function useLocale() {
  const store = useContext(LocaleContext);
  if (!store) throw new Error("LocaleProvider ёфт нашуд");
  return useStore(store);
}

// Забони аккаунт аз забони пештараи браузер болотар аст.
export function AccountLocaleProvider(props: {
  initial: Locale;
  children: ReactNode;
}) {
  useEffect(() => remember(props.initial), [props.initial]);
  return <LocaleProvider {...props} />;
}

// const t = useT();  t.auth.login.title
export const useT = () => messages[useLocale().locale];
