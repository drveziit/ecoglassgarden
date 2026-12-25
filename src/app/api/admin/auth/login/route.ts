import { z } from "zod";
import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { signInAdmin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`admin-login:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return apiError("RATE_LIMITED", `Too many login attempts. Retry in ${limit.retryAfterSec}s.`, 429);
    }

    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Valid email and password are required.", 422);
    }

    const res = await signInAdmin(parsed.data.email, parsed.data.password);
    if (!res.ok) {
      return apiError("UNAUTHORIZED", res.message, res.status);
    }

    return apiSuccess(res.session, "Signed in successfully", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
