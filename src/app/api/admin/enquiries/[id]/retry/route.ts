import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { retryOutboxJobForAdmin } from "@/lib/repository";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { id } = await context.params;
    const job = await retryOutboxJobForAdmin(id);
    if (!job) return apiError("NOT_FOUND", "Enquiry notification job not found.", 404);
    return apiSuccess(job, "Notification retry processed", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
