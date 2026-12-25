import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { saveLocalCustomerUpload } from "@/lib/repository";
import { isSupabaseConfigured } from "@/lib/supabase";

// Local dev receiver for signed customer reference uploads (when Supabase Storage is not configured).
export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (isSupabaseConfigured()) {
    return apiError("NOT_FOUND", "Use the Supabase signed upload URL directly.", 404);
  }

  try {
    const { id } = await context.params;
    const arrayBuffer = await request.arrayBuffer();
    const res = await saveLocalCustomerUpload(id, new Uint8Array(arrayBuffer));
    if (!res.ok) {
      return apiError(res.code, res.message, res.status);
    }
    return apiSuccess({ storagePath: res.storagePath }, "Reference image uploaded securely", 200);
  } catch (err) {
    return apiError("UPLOAD_FAILED", sanitizeServerError(err), 500);
  }
}
