// Дархост ба сервер. Хатои сервер: { code, messageKey, fieldErrors?, requestId }
export async function api(path, { method = 'GET', body, headers } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(data?.code || 'NETWORK_ERROR'), { status: response.status, ...data });
  return data;
}
