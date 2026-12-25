import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";
import { readLocalPrivateUpload } from "@/lib/repository";

// Strictly admin-authenticated endpoint for serving private customer enquiry reference images
// in local preview mode (never publicly accessible, PRD §12 & TDD §7.2).
export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return apiError("UNAUTHORIZED", "Administrator login required.", 401);

  const { searchParams } = new URL(request.url);
  const relPath = searchParams.get("path") || "";
  const file = readLocalPrivateUpload(relPath);
  if (!file) {
    return apiError("NOT_FOUND", "Private reference image not found.", 404);
  }

  return new NextResponse(new Uint8Array(file.bytes), {
    status: 200,
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": "private, max-age=60",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
