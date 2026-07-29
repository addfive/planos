import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const ENCRYPTED_PREFIX = "enc:v1:";

function getEncryptionKey() {
  const configuredKey = process.env.APP_ENCRYPTION_KEY?.trim();
  if (!configuredKey && process.env.NODE_ENV === "production") {
    throw new Error("APP_ENCRYPTION_KEY is required in production");
  }

  return createHash("sha256")
    .update(configuredKey || "planos-local-development-encryption-key")
    .digest();
}

export function encryptSecret(value?: string | null) {
  const plainText = value?.trim();
  if (!plainText) return null;
  if (plainText.startsWith(ENCRYPTED_PREFIX)) return plainText;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString("base64url")}:${authTag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptSecret(value?: string | null) {
  if (!value) return null;
  if (!value.startsWith(ENCRYPTED_PREFIX)) return value;

  const [ivValue, authTagValue, encryptedValue] = value.slice(ENCRYPTED_PREFIX.length).split(":");
  if (!ivValue || !authTagValue || !encryptedValue) {
    throw new Error("Encrypted secret is malformed");
  }

  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(authTagValue, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, "base64url")),
    decipher.final()
  ]).toString("utf8");
}

export function isEncryptedSecret(value?: string | null) {
  return Boolean(value?.startsWith(ENCRYPTED_PREFIX));
}
