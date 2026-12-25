import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { createProduct, listProducts } from "@/lib/repository";
import { productInputSchema, zodFieldErrors } from "@/lib/validation";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const products = await listProducts({ includeUnpublished: true });
    return apiSuccess(products, "Products retrieved", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const body = await request.json().catch(() => null);
    const parsed = productInputSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Check product fields.", 422, zodFieldErrors(parsed.error));
    }
    const created = await createProduct(parsed.data);
    revalidatePath("/");
    return apiSuccess(created, "Product created successfully", 201);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
