import { timingSafeEqual } from "node:crypto";

/**
 * PBKDF2-SHA256 via Web Crypto, so the same hashes work in Bun and in Workers.
 *
 * The iteration count is deliberately modest so a login fits the Workers Free
 * CPU budget (10 ms). That is only safe because accounts are required to use
 * long, randomly generated passwords (see MIN_PASSWORD_LENGTH): their entropy,
 * not the KDF cost, is what makes an offline attack infeasible.
 */
const ITERATIONS = 10_000;
const SALT_BYTES = 16;
const KEY_BITS = 256;
const PREFIX = "pbkdf2_sha256";

export const MIN_PASSWORD_LENGTH = 20;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

const derive = async (password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, KEY_BITS);
  return new Uint8Array(bits);
};

/** Returns `pbkdf2_sha256$<iterations>$<salt>$<hash>` (base64 parts). */
export const hashPassword = async (password: string) => {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, ITERATIONS);
  return [PREFIX, ITERATIONS, toBase64(salt), toBase64(hash)].join("$");
};

export const verifyPassword = async (password: string, stored: string) => {
  const [prefix, iterations, salt, hash] = stored.split("$");
  if (prefix !== PREFIX || !iterations || !salt || !hash) return false;

  const expected = fromBase64(hash);
  const actual = await derive(password, fromBase64(salt), Number(iterations));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};
