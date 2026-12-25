import crypto from "node:crypto";

interface RateBucket {
  timestamps: number[];
}

const ipBuckets = new Map<string, RateBucket>();
const recentFingerprints = new Map<string, number>();

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

/**
 * Sliding-window IP rate limiter (TDD §11.2 & §14.4).
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = ipBuckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    ipBuckets.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  ipBuckets.set(key, bucket);
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Prevents accidental duplicate submissions of identical phone + category + message within 3 minutes (PRD §6.3, TDD §15).
 */
export function checkDuplicateSubmission(phone: string, categoryId: string, message: string): boolean {
  const now = Date.now();
  const ttlMs = 3 * 60 * 1000;
  for (const [hash, ts] of recentFingerprints.entries()) {
    if (now - ts > ttlMs) recentFingerprints.delete(hash);
  }
  const hash = crypto
    .createHash("sha256")
    .update(`${phone}|${categoryId}|${message.trim().toLowerCase()}`)
    .digest("hex");

  const prev = recentFingerprints.get(hash);
  if (prev && now - prev < ttlMs) {
    return true;
  }
  recentFingerprints.set(hash, now);
  return false;
}

/**
 * Optional Cloudflare Turnstile bot verification when TURNSTILE_SECRET_KEY is configured (TDD §11.2).
 */
export async function verifyTurnstileToken(token: string | null | undefined, remoteIp: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    // Turnstile not configured in local dev; honeypot + rate limiting still enforce spam protection
    return true;
  }
  if (!token) return false;

  try {
    const body = new URLSearchParams();
    body.set("secret", secret);
    body.set("response", token);
    body.set("remoteip", remoteIp);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

export function resetRateLimitersForTest() {
  ipBuckets.clear();
  recentFingerprints.clear();
}
