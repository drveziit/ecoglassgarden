import { apiSuccess } from "@/lib/api";
import { signOutAdmin } from "@/lib/auth";

export async function POST() {
  await signOutAdmin();
  return apiSuccess({ signedOut: true }, "Signed out successfully", 200);
}
