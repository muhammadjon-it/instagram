const SECRET_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "accesstoken",
  "refreshtoken",
  "authorization",
  "cookie",
  "secret",
  "code2fa",
  "backupcode",
  "backupcodes",
  "newpassword",
  "payload",
  "email",
  "phone",
  "body",
  "caption",
  "note",
  "text",
]);

export function createSafeLogger(write = console.log) {
  return {
    info(event, fields = {}) {
      write(JSON.stringify({ level: "info", event, ...redact(fields) }));
    },
    error(event, fields = {}) {
      write(JSON.stringify({ level: "error", event, ...redact(fields) }));
    },
  };
}

function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SECRET_KEYS.has(key.toLowerCase()) ? "[REDACTED]" : redact(item),
    ]),
  );
}
