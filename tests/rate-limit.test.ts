import { beforeEach, describe, expect, it } from "vitest";
import {
  checkDuplicateSubmission,
  checkRateLimit,
  resetRateLimitersForTest,
} from "../src/lib/rate-limit";

describe("Rate Limiter & Duplicate Enquiry Guard (TDD §11.2, §14.4, §15)", () => {
  beforeEach(() => {
    resetRateLimitersForTest();
  });

  it("allows requests within window and blocks bursts exceeding maxRequests", () => {
    const key = "enquiry:203.0.113.10";
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit(key, 5, 60_000).allowed).toBe(true);
    }
    const blocked = checkRateLimit(key, 5, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it("detects identical repeat enquiry submissions within 3 minutes while allowing distinct enquiries", () => {
    expect(
      checkDuplicateSubmission("+919830012345", "cat-1", "Need a custom 4ft aquarium for my living room."),
    ).toBe(false);
    expect(
      checkDuplicateSubmission("+919830012345", "cat-1", "  need a custom 4ft aquarium for my living room. "),
    ).toBe(true);
    expect(
      checkDuplicateSubmission("+919830012345", "cat-2", "Need aquatic plants and soil as well."),
    ).toBe(false);
  });
});
