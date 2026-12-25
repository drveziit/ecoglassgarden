import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { saveLocalAdminPublicUpload } from "@/lib/repository";
import { isSupabaseConfigured } from "@/lib/supabase";

export async function PUT(request: Request) {
  if (isSupabaseConfigured()) {
    return apiError("NOT_FOUND", "Use the Supabase signed upload URL directly.", 404);
  }
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { searchParams } = new URL(request.url);
    const relPath = searchParams.get("path") || "";
    const bytes = new Uint8Array(await request.arrayBuffer());
    const saved = saveLocalAdminPublicUpload(relPath, bytes);
    if (!saved.ok) {
      return apiError(saved.code, saved.message, saved.status);
    }
    return apiSuccess({ publicUrl: saved.publicUrl }, "Image uploaded successfully", 200);
  } catch (err) {
    return apiError("UPLOAD_FAILED", sanitizeServerError(err), 500);
  }
}
