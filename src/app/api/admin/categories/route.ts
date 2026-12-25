import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { createCategory, listCategories } from "@/lib/repository";
import { categoryInputSchema, zodFieldErrors } from "@/lib/validation";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const categories = await listCategories(true);
    return apiSuccess(categories, "Categories retrieved", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const body = await request.json().catch(() => null);
    const parsed = categoryInputSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Check category fields.", 422, zodFieldErrors(parsed.error));
    }
    const created = await createCategory(parsed.data);
    revalidatePath("/");
    return apiSuccess(created, "Category created successfully", 201);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
