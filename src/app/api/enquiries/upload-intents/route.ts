import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createCustomerUploadIntent } from "@/lib/repository";
import { uploadIntentRequestSchema, zodFieldErrors } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`upload-intent:${ip}`, 10, 10 * 60 * 1000);
    if (!limit.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Too many upload requests. Please try again in ${limit.retryAfterSec} seconds.`,
        429,
      );
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return apiError("INVALID_JSON", "Request body must be valid JSON.", 400);
    }

    const parsed = uploadIntentRequestSchema.safeParse(body);
    if (!parsed.success) {
      const fields = zodFieldErrors(parsed.error);
      const isTooLarge = parsed.error.issues.some((i) => i.code === "too_big" && i.path[0] === "fileSize");
      return apiError(
        isTooLarge ? "FILE_TOO_LARGE" : "VALIDATION_ERROR",
        Object.values(fields)[0] || "Invalid upload request.",
        isTooLarge ? 413 : 422,
        fields,
      );
    }

    const result = await createCustomerUploadIntent(parsed.data);
    return apiSuccess(result, "Upload permission generated", 201);
  } catch (err) {
    return apiError("UPLOAD_INTENT_ERROR", sanitizeServerError(err), 422);
  }
}
