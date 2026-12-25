import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { deleteProduct, getProductById, updateProduct } from "@/lib/repository";
import { productInputSchema, zodFieldErrors } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { id } = await context.params;
    const product = await getProductById(id);
    if (!product) return apiError("NOT_FOUND", "Product not found.", 404);
    return apiSuccess(product, "Product retrieved", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = productInputSchema.partial().safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Check product fields.", 422, zodFieldErrors(parsed.error));
    }
    const updated = await updateProduct(id, parsed.data);
    if (!updated) return apiError("NOT_FOUND", "Product not found.", 404);
    revalidatePath("/");
    return apiSuccess(updated, "Product updated successfully", 200);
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
    const ok = await deleteProduct(id);
    if (!ok) return apiError("NOT_FOUND", "Product not found.", 404);
    revalidatePath("/");
    return apiSuccess({ deletedId: id }, "Product deleted successfully", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
