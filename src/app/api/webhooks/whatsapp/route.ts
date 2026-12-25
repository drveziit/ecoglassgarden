import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { apiError, apiSuccess } from "@/lib/api";

// Meta WhatsApp Cloud API Webhook verification & status callback handler (TDD §3.1 & §13.3)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return apiError("FORBIDDEN", "Webhook verification failed.", 403);
}

export async function POST(request: Request) {
  const secret = process.env.META_APP_SECRET?.trim();
  const rawBody = await request.text();

  if (secret) {
    const sigHeader = request.headers.get("x-hub-signature-256") || "";
    const expected = `sha256=${crypto.createHmac("sha256", secret).update(rawBody).digest("hex")}`;
    const a = Buffer.from(sigHeader);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return apiError("INVALID_SIGNATURE", "Webhook signature mismatch.", 401);
    }
  }

  return apiSuccess({ received: true }, "Webhook acknowledged", 200);
}
