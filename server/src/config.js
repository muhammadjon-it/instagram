export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT || 4000),
    nodeEnv: env.NODE_ENV || "development",
    mediaRoot: env.MEDIA_ROOT || "./var/media",
  };
}
