import { describe, expect, test } from "bun:test";
import { createRateLimiter } from "@/lib/rateLimiter";

describe("createRateLimiter", () => {
  const setup = () => {
    let time = 0;
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000, now: () => time });
    return { limiter, advance: (ms: number) => { time += ms; } };
  };

  test("blocks a key once it reaches the limit", () => {
    const { limiter } = setup();
    limiter.hit("a");
    limiter.hit("a");
    expect(limiter.retryAfter("a")).toBe(0);
    limiter.hit("a");
    expect(limiter.retryAfter("a")).toBe(60);
  });

  test("keys are independent", () => {
    const { limiter } = setup();
    for (let i = 0; i < 3; i++) limiter.hit("a");
    expect(limiter.retryAfter("b")).toBe(0);
  });

  test("unblocks after the window expires", () => {
    const { limiter, advance } = setup();
    for (let i = 0; i < 3; i++) limiter.hit("a");
    advance(30_000);
    expect(limiter.retryAfter("a")).toBe(30);
    advance(30_000);
    expect(limiter.retryAfter("a")).toBe(0);
  });

  test("reset clears the key", () => {
    const { limiter } = setup();
    for (let i = 0; i < 3; i++) limiter.hit("a");
    limiter.reset("a");
    expect(limiter.retryAfter("a")).toBe(0);
  });
});
