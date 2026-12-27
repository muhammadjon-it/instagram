// TOTP_KEY: 32 байт дар base64 (docs/database-setup.md). Бе он танҳо 2FA бо Email кор мекунад.
function readTotpKey(value) {
  if (!value) return null;
  const key = Buffer.from(value, "base64");
  if (key.length !== 32)
    throw new Error("TOTP_KEY бояд 32 байт дар base64 бошад");
  return key;
}

// ICE_SERVERS: рӯйхати JSON барои зангҳо, масалан [{"urls":"stun:..."}]. Холӣ: танҳо дар як шабака (R-112).
function readIceServers(value) {
  if (!value) return [];
  const list = JSON.parse(value);
  if (!Array.isArray(list)) throw new Error("ICE_SERVERS бояд рӯйхат бошад");
  return list;
}

export function loadConfig(env = process.env) {
  const origins = (env.APP_ORIGIN || "http://localhost:3000")
    .split(",")
    .map((origin) => new URL(origin.trim()).origin);
  return {
    port: Number(env.PORT || 4000),
    nodeEnv: env.NODE_ENV || "development",
    mediaRoot: env.MEDIA_ROOT || "./var/media",
    // "database": файлҳо дар база низ нусха доранд (docs/deploy.md).
    fileStore: env.FILE_STORE || "disk",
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
    iceServers: readIceServers(env.ICE_SERVERS),
    // Эфири зинда (docs/database-setup.md). Пешфарз 1 обуначӣ, бо LIVE_MIN_FOLLOWERS зиёд кардан мумкин аст.
    broadcast: {
      minFollowers: Number(env.LIVE_MIN_FOLLOWERS || 1),
      maxViewers: Number(env.LIVE_MAX_VIEWERS || 50),
      ip: env.LIVE_IP || "127.0.0.1",
      port: Number(env.LIVE_PORT || 40000),
      mediaRoot: env.MEDIA_ROOT || "./var/media",
    },
    // Чанд обуначӣ барои сохтани канал лозим аст (R-177).
    channelMinFollowers: Number(env.CHANNEL_MIN_FOLLOWERS || 0),
    // Cookie-и Secure танҳо дар https кор мекунад.
    secure: origins.every((origin) => origin.startsWith("https:")),
  };
}
