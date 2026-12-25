import { revalidatePath } from "next/cache";
import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { deleteEnquiryForAdmin, getEnquiryByIdForAdmin } from "@/lib/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { id } = await context.params;
    const enquiry = await getEnquiryByIdForAdmin(id);
    if (!enquiry) return apiError("NOT_FOUND", "Enquiry not found.", 404);
    return apiSuccess(enquiry, "Enquiry retrieved", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  try {
    const { id } = await context.params;
    const deleted = await deleteEnquiryForAdmin(id);
    if (!deleted) return apiError("NOT_FOUND", "Enquiry not found.", 404);
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/dashboard/enquiries");
    return apiSuccess({ deletedId: id }, "Enquiry and any private attachment deleted", 200);
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
