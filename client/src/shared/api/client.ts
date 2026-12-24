type ApiOptions = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
};

// Хатои сервер ва рамзи HTTP. Агар ҷавоб JSON набошад, танҳо status ҳаст.
export type ApiError = Error & {
  status: number;
  code?: string;
  messageKey?: string;
  fieldErrors?: Record<string, { code: string }>;
  requestId?: string;
};

export async function api<T = unknown>(
  path: string,
  { method = "GET", body, headers }: ApiOptions = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw Object.assign(new Error(data?.code || "NETWORK_ERROR"), {
      status: response.status,
      ...data,
    }) as ApiError;
  return data as T;
}
