import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { deleteGalleryProject, updateGalleryProject } from "@/lib/repository";
import { galleryProjectInputSchema, zodFieldErrors } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = galleryProjectInputSchema.partial().safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Check gallery project fields.", 422, zodFieldErrors(parsed.error));
    }
    const updated = await updateGalleryProject(id, parsed.data);
    if (!updated) return apiError("NOT_FOUND", "Gallery project not found.", 404);
    revalidatePath("/");
    return apiSuccess(updated, "Gallery project updated successfully", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { id } = await context.params;
    const ok = await deleteGalleryProject(id);
    if (!ok) return apiError("NOT_FOUND", "Gallery project not found.", 404);
    revalidatePath("/");
    return apiSuccess({ deletedId: id }, "Gallery project deleted successfully", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
