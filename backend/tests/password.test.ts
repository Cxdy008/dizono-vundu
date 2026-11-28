import { describe, expect, test } from "bun:test";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("password hashing", () => {
  test("verifies the original password and rejects others", async () => {
    const hash = await hashPassword("a-long-random-password-123");
    expect(await verifyPassword("a-long-random-password-123", hash)).toBe(true);
    expect(await verifyPassword("a-long-random-password-124", hash)).toBe(false);
  });

  test("uses a fresh salt for every hash", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });

  test("stores the algorithm and iteration count with the hash", async () => {
    expect(await hashPassword("x")).toMatch(/^pbkdf2_sha256\$\d+\$[^$]+\$[^$]+$/);
  });

  test("rejects malformed or foreign hashes instead of throwing", async () => {
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "$argon2id$v=19$m=65536,t=2,p=1$abc$def")).toBe(false);
    expect(await verifyPassword("x", "pbkdf2_sha256$10000$AAAA")).toBe(false);
  });
});
