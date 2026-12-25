import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { listProducts } from "@/lib/repository";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const categorySlug = searchParams.get("category") || undefined;
    const featuredOnly = searchParams.get("featured") === "true";
    const products = await listProducts({
      includeUnpublished: false,
      categorySlug,
      featuredOnly,
    });
    return apiSuccess(products, "Published products retrieved", 200, {
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
    });
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
