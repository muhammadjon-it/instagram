const SECRET_KEYS = new Set(['password', 'passwordHash', 'token', 'accessToken', 'refreshToken', 'authorization']);

export function createSafeLogger(write = console.log) {
  return {
    info(event, fields = {}) { write(JSON.stringify({ level: 'info', event, ...redact(fields) })); },
    error(event, fields = {}) { write(JSON.stringify({ level: 'error', event, ...redact(fields) })); },
  };
}

function redact(value) {
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, SECRET_KEYS.has(key) ? '[REDACTED]' : item && typeof item === 'object' ? redact(item) : item]));
}
