import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getSiteContent } from "@/lib/repository";

export async function GET() {
  try {
    const content = await getSiteContent();
    return apiSuccess(content, "Website content retrieved", 200, {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    });
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
