import { NextResponse } from "next/server";
import type { ApiErrorResponse, ApiSuccessResponse } from "./types";

export function apiSuccess<T>(
  data: T,
  message = "Operation completed successfully",
  status = 200,
  headers?: HeadersInit,
) {
  const body: ApiSuccessResponse<T> = {
    success: true,
    data,
    message,
  };
  return NextResponse.json(body, { status, headers });
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  fields?: Record<string, string>,
) {
  const body: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message,
      ...(fields ? { fields } : {}),
    },
  };
  return NextResponse.json(body, { status });
}

export function sanitizeServerError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[REDACTED_DSN]")
    .slice(0, 300);
}
