import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { listEnquiriesForAdmin } from "@/lib/repository";

// Read-only enquiry inbox per PRD §6.6 & TDD §8.3
export async function GET() {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const enquiries = await listEnquiriesForAdmin();
    return apiSuccess(enquiries, "Enquiries retrieved", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
