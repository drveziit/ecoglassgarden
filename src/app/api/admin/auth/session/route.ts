import { apiError, apiSuccess } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Administrator authentication required.", 401);
  }
  return apiSuccess(session, "Active administrator session", 200);
}
