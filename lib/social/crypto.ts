import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/** Tokens for the social accounts are stored encrypted (AES-256-GCM, key derived from SESSION_SECRET). */
const key = () => createHash("sha256").update(`social:${process.env.SESSION_SECRET || ""}`).digest();

export function seal(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64");
}

export function open(sealed: string): string {
  const b = Buffer.from(sealed, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
