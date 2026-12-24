export function loadConfig(env = process.env) {
  const origins = (env.APP_ORIGIN || "http://localhost:3000")
    .split(",")
    .map((origin) => new URL(origin.trim()).origin);
  return {
    port: Number(env.PORT || 4000),
    nodeEnv: env.NODE_ENV || "development",
    mediaRoot: env.MEDIA_ROOT || "./var/media",
    origins,
    // Cookie-и Secure танҳо дар https кор мекунад.
    secure: origins.every((origin) => origin.startsWith("https:")),
  };
}
