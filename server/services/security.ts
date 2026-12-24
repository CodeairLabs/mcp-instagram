import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
export const opaque = () => randomBytes(32).toString("base64url");
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("base64url");
export function signed(raw: Buffer, signature: string, key: string) {
  const expected = Buffer.from(
    "sha256=" + createHmac("sha256", key).update(raw).digest("hex"),
  );
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export function seal(token: string, id: string, key: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), iv);
  cipher.setAAD(Buffer.from(id));
  return Buffer.concat([
    iv,
    cipher.update(token),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
}
export function open(value: string, id: string, keys: string[]) {
  const data = Buffer.from(value, "base64");
  for (const key of keys) {
    try {
      const cipher = createDecipheriv(
        "aes-256-gcm",
        Buffer.from(key, "hex"),
        data.subarray(0, 12),
      );
      cipher.setAAD(Buffer.from(id));
      cipher.setAuthTag(data.subarray(-16));
      return Buffer.concat([
        cipher.update(data.subarray(12, -16)),
        cipher.final(),
      ]).toString();
    } catch {
      continue;
    }
  }
  throw Error("Credential unavailable");
}
