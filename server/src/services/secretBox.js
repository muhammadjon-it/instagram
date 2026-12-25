import crypto from "node:crypto";

// Калиди Authenticator дар база бо AES-256-GCM рамзгузорӣ мешавад.
// accountId қисми муҳр аст: сатрро ба ҳисоби дигар кӯчондан намешавад.
export function createSecretBox(key) {
  if (!key) return null;
  return {
    seal(bytes, accountId) {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
      cipher.setAAD(Buffer.from(accountId));
      const body = Buffer.concat([cipher.update(bytes), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
    },
    // Калиди иваз ё гумшуда: null.
    open(text, accountId) {
      try {
        const data = Buffer.from(text, "base64");
        const cipher = crypto.createDecipheriv(
          "aes-256-gcm",
          key,
          data.subarray(0, 12),
        );
        cipher.setAAD(Buffer.from(accountId));
        cipher.setAuthTag(data.subarray(12, 28));
        return Buffer.concat([
          cipher.update(data.subarray(28)),
          cipher.final(),
        ]);
      } catch {
        return null;
      }
    },
  };
}
