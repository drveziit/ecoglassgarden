import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getProductBySlug } from "@/lib/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const product = await getProductBySlug(slug, false);
    if (!product) {
      return apiError("NOT_FOUND", "Product not found.", 404);
    }
    return apiSuccess(product, "Product retrieved", 200, {
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
    });
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
