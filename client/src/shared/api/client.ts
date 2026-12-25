type ApiOptions = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  keepalive?: boolean; // дархост ҳангоми бастани саҳифа ҳам меравад
};

// Хатои сервер ва рамзи HTTP. status 0: алоқа нест.
export type ApiError = Error & {
  status: number;
  code?: string;
  messageKey?: string;
  fieldErrors?: Record<string, { code: string }>;
  retryAfterSeconds?: number;
  requestId?: string;
};

export const toError = (status: number, data?: object | null) =>
  Object.assign(new Error("API"), {
    status,
    code: "NETWORK_ERROR",
    messageKey: "errors.apiUnavailable",
    ...data,
  }) as ApiError;

// Сессия тамом шуд: ба саҳифаи вуруд, бе огоҳии «саҳифаро тарк мекунед?».
let ended = false;
export const sessionEnded = () => ended;
export function endSession() {
  ended = true;
  window.location.replace("/login");
}

export async function api<T = unknown>(
  path: string,
  { method = "GET", body, headers, keepalive }: ApiOptions = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    keepalive,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw toError(0);
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw toError(response.status, data);
  return data as T;
}
