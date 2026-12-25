import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { deleteCategorySafe, updateCategory } from "@/lib/repository";
import { categoryInputSchema, zodFieldErrors } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = categoryInputSchema.partial().safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Check category fields.", 422, zodFieldErrors(parsed.error));
    }
    const updated = await updateCategory(id, parsed.data);
    if (!updated) return apiError("NOT_FOUND", "Category not found.", 404);
    revalidatePath("/");
    return apiSuccess(updated, "Category updated successfully", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const reassignTo = searchParams.get("reassignTo");
    const result = await deleteCategorySafe(id, reassignTo);
    if (!result.ok) {
      const status = result.code === "NOT_FOUND" ? 404 : result.code === "CATEGORY_IN_USE" ? 409 : 422;
      return apiError(result.code, result.message, status);
    }
    revalidatePath("/");
    return apiSuccess({ deletedId: id }, "Category deleted safely", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
