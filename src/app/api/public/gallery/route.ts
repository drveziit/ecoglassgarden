import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { listGalleryProjects } from "@/lib/repository";

export async function GET() {
  try {
    const projects = await listGalleryProjects(false);
    return apiSuccess(projects, "Published gallery projects retrieved", 200, {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    });
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
