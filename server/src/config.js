// TOTP_KEY: 32 байт дар base64 (docs/database-setup.md). Бе он танҳо 2FA бо Email кор мекунад.
function readTotpKey(value) {
  if (!value) return null;
  const key = Buffer.from(value, "base64");
  if (key.length !== 32)
    throw new Error("TOTP_KEY бояд 32 байт дар base64 бошад");
  return key;
}

export function loadConfig(env = process.env) {
  const origins = (env.APP_ORIGIN || "http://localhost:3000")
    .split(",")
    .map((origin) => new URL(origin.trim()).origin);
  return {
    port: Number(env.PORT || 4000),
    nodeEnv: env.NODE_ENV || "development",
    mediaRoot: env.MEDIA_ROOT || "./var/media",
    smtpUrl: env.SMTP_URL,
    from: env.MAIL_FROM,
    // Zud SMS (docs/database-setup.md). Бе калид SMS ба outbox навишта мешавад.
    sms: {
      login: env.ZUDSMS_LOGIN,
      key: env.ZUDSMS_HASH,
      sender: env.ZUDSMS_SENDER,
    },
    origins,
    totpKey: readTotpKey(env.TOTP_KEY),
    // Cookie-и Secure танҳо дар https кор мекунад.
    secure: origins.every((origin) => origin.startsWith("https:")),
  };
}
