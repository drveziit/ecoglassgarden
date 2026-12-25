import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { listCategories } from "@/lib/repository";

export async function GET() {
  try {
    const categories = await listCategories(false);
    return apiSuccess(categories, "Published categories retrieved", 200, {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    });
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
