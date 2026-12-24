import { cookies } from "next/headers";
import { cache } from "react";
import type { Session } from "./session";

const API_URL = process.env.API_URL || "http://localhost:4000";

// Дар сервер, пеш аз нишон додани саҳифа. null: корбар ворид нашудааст.
export const readSession = cache(async (): Promise<Session | null> => {
  const cookie = (await cookies()).toString();
  if (!cookie.includes("ig_session=")) return null;
  const response = await fetch(`${API_URL}/api/auth/me`, {
    headers: { cookie },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`API ${response.status}`);
  return response.json();
});
