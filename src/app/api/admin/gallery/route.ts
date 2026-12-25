import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { createGalleryProject, listGalleryProjects } from "@/lib/repository";
import { galleryProjectInputSchema, zodFieldErrors } from "@/lib/validation";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const projects = await listGalleryProjects(true);
    return apiSuccess(projects, "Gallery projects retrieved", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const body = await request.json().catch(() => null);
    const parsed = galleryProjectInputSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", "Check gallery project fields.", 422, zodFieldErrors(parsed.error));
    }
    const created = await createGalleryProject(parsed.data);
    revalidatePath("/");
    return apiSuccess(created, "Gallery project created successfully", 201);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
