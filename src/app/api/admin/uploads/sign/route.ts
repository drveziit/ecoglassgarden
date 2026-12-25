import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { createAdminSignedUpload } from "@/lib/repository";
import { adminUploadSignSchema, zodFieldErrors } from "@/lib/validation";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminUploadSignSchema.safeParse(body);
    if (!parsed.success) {
      const fields = zodFieldErrors(parsed.error);
      const isTooLarge = parsed.error.issues.some((i) => i.code === "too_big" && i.path[0] === "fileSize");
      return apiError(
        isTooLarge ? "FILE_TOO_LARGE" : "VALIDATION_ERROR",
        Object.values(fields)[0] || "Invalid upload sign request.",
        isTooLarge ? 413 : 422,
        fields,
      );
    }
    const signed = await createAdminSignedUpload(parsed.data);
    return apiSuccess(signed, "Signed admin upload URL generated", 201);
  } catch (err) {
    return apiError("UPLOAD_SIGN_ERROR", sanitizeServerError(err), 422);
  }
}
