import { sanitizeServerError } from "./api";
import type { Enquiry } from "./types";
import { calculateRetryDelayMinutes, MAX_NOTIFICATION_ATTEMPTS } from "./validation";

export interface WhatsAppDispatchResult {
  sent: boolean;
  providerMessageId: string | null;
  error: string | null;
  nextStatus: "sent" | "pending" | "failed";
  nextAttemptAt: string;
}

export function isWhatsAppApiConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() &&
      process.env.WHATSAPP_RECIPIENT_NUMBER?.trim(),
  );
}

/**
 * Formats the short human-readable enquiry reference code (TDD §10.3: EG-XXXXXXXX).
 */
export function formatEnquiryCode(enquiryId: string): string {
  return `EG-${enquiryId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase()}`;
}

/**
 * Sends an approved Meta WhatsApp Business Cloud API template notification to the designated
 * business recipient (TDD §10.1–§10.5). Never throws; returns structured delivery outcome so
 * enquiry persistence is completely decoupled from messaging availability.
 */
export async function dispatchWhatsAppNotification(
  enquiry: Enquiry,
  attemptNumber: number,
): Promise<WhatsAppDispatchResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const recipient = process.env.WHATSAPP_RECIPIENT_NUMBER?.trim();
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim() || "ecoglass_new_enquiry";
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "en";
  const apiVersion = process.env.WHATSAPP_GRAPH_API_VERSION?.trim() || "v21.0";

  const makeFailure = (msg: string): WhatsAppDispatchResult => {
    const delayMin = calculateRetryDelayMinutes(attemptNumber);
    const exhausted = delayMin === null || attemptNumber >= MAX_NOTIFICATION_ATTEMPTS;
    const nextAt = new Date(Date.now() + (delayMin ?? 60) * 60_000).toISOString();
    return {
      sent: false,
      providerMessageId: null,
      error: sanitizeServerError(msg),
      nextStatus: exhausted ? "failed" : "pending",
      nextAttemptAt: nextAt,
    };
  };

  if (!token || !phoneNumberId || !recipient) {
    return makeFailure(
      "WhatsApp Cloud API credentials not configured yet (enquiry safely saved in inbox; retry ready once Meta onboarding is complete).",
    );
  }

  try {
    const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    const enquiryCode = formatEnquiryCode(enquiry.id);
    const refNote = enquiry.reference_image_path ? "Attached" : "Not provided";

    const payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: recipient.replace(/[^\d]/g, ""),
      type: "template",
      template: {
        name: templateName,
        language: { code: templateLang },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: enquiryCode },
              { type: "text", text: enquiry.full_name.slice(0, 100) },
              { type: "text", text: enquiry.phone.slice(0, 32) },
              { type: "text", text: enquiry.category_label.slice(0, 80) },
              { type: "text", text: `${enquiry.message.slice(0, 260)} (Reference image: ${refNote})` },
            ],
          },
        ],
      },
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const body = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return makeFailure(
        `Meta WhatsApp API HTTP ${res.status}: ${body.error?.message || "Delivery rejected"}`,
      );
    }

    return {
      sent: true,
      providerMessageId: body.messages?.[0]?.id ?? null,
      error: null,
      nextStatus: "sent",
      nextAttemptAt: new Date().toISOString(),
    };
  } catch (err) {
    return makeFailure(err instanceof Error ? err.message : String(err));
  }
}
