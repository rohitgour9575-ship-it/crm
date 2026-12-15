import crypto from "node:crypto";

function getAesKey(): Buffer {
  const raw = process.env.PAN_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error("PAN_ENCRYPTION_KEY environment variable is not set");
  }
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) {
    // Derive a deterministic 32-byte key if a passphrase was provided in dev
    return crypto.createHash("sha256").update(raw).digest();
  }
  return buf;
}

function getHmacKey(): Buffer {
  const raw = process.env.PAN_HMAC_SECRET;
  if (!raw) {
    throw new Error("PAN_HMAC_SECRET environment variable is not set");
  }
  return Buffer.from(raw, "utf8");
}

export function normalizePan(pan: string): string {
  return pan.trim().toUpperCase();
}

export function maskPan(pan: string): string {
  const clean = normalizePan(pan);
  if (clean.length !== 10) return "**********";
  return `${clean.slice(0, 2)}***${clean.slice(5, 6)}***${clean.slice(9)}`;
}

export function hashPan(pan: string): string {
  const clean = normalizePan(pan);
  return crypto.createHmac("sha256", getHmacKey()).update(clean).digest("hex");
}

export function encryptPan(pan: string): string {
  const clean = normalizePan(pan);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptPan(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(":");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Invalid encrypted PAN payload");
  }
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getAesKey(),
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

