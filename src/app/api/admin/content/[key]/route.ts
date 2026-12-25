import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { updateSiteContentKey } from "@/lib/repository";
import { isSiteContentKey } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ key: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { key } = await context.params;
    if (!isSiteContentKey(key)) {
      return apiError("INVALID_CONTENT_KEY", `Unsupported site content key: ${key}`, 400);
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return apiError("VALIDATION_ERROR", "Content value must be a JSON object.", 422);
    }

    const updated = await updateSiteContentKey(key, body as Record<string, unknown>);
    revalidatePath("/");
    return apiSuccess(updated, `Content section '${key}' updated`, 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
