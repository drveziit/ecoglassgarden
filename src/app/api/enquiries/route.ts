import { apiError, apiSuccess, sanitizeServerError } from "@/lib/api";
import {
  checkDuplicateSubmission,
  checkRateLimit,
  getClientIp,
  verifyTurnstileToken,
} from "@/lib/rate-limit";
import { createEnquiryWithOutbox } from "@/lib/repository";
import {
  enquirySubmissionSchema,
  normalizePhoneNumber,
  zodFieldErrors,
} from "@/lib/validation";
import { formatEnquiryCode } from "@/lib/whatsapp";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`enquiry:${ip}`, 6, 15 * 60 * 1000);
    if (!limit.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Too many enquiries submitted recently. Please wait ${limit.retryAfterSec} seconds or message us directly on WhatsApp.`,
        429,
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return apiError("INVALID_JSON", "Invalid enquiry payload.", 400);
    }

    // Silent honeypot check for basic bot submissions
    if (typeof (body as Record<string, unknown>).websiteHoneypot === "string" && (body as Record<string, string>).websiteHoneypot.trim().length > 0) {
      return apiError("SPAM_DETECTED", "Submission rejected.", 400);
    }

    const parsed = enquirySubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        "VALIDATION_ERROR",
        "Please check the highlighted fields and try again.",
        422,
        zodFieldErrors(parsed.error),
      );
    }

    const captchaOk = await verifyTurnstileToken(parsed.data.captchaToken, ip);
    if (!captchaOk) {
      return apiError("CAPTCHA_FAILED", "Bot verification failed. Please retry.", 422);
    }

    const normalizedPhone = normalizePhoneNumber(parsed.data.phone);
    if (!normalizedPhone) {
      return apiError("VALIDATION_ERROR", "Invalid phone number.", 422, {
        phone: "Enter a valid 10-digit Indian mobile number or international number.",
      });
    }

    if (checkDuplicateSubmission(normalizedPhone, parsed.data.categoryId, parsed.data.message)) {
      return apiError(
        "DUPLICATE_SUBMISSION",
        "It looks like you just submitted this enquiry. Our team has received it and will contact you shortly.",
        409,
      );
    }

    const result = await createEnquiryWithOutbox({
      fullName: parsed.data.fullName,
      phone: normalizedPhone,
      categoryId: parsed.data.categoryId,
      message: parsed.data.message,
      uploadIntentId: parsed.data.uploadIntentId ?? null,
    });

    if (!result.ok) {
      return apiError(result.code, result.message, result.status, result.fields);
    }

    return apiSuccess(
      {
        enquiryId: result.enquiry.id,
        referenceCode: formatEnquiryCode(result.enquiry.id),
        createdAt: result.enquiry.created_at,
      },
      "Your enquiry has been submitted. Our team will reach out via WhatsApp or phone shortly.",
      201,
    );
  } catch (err) {
    return apiError("INTERNAL_ERROR", sanitizeServerError(err), 500);
  }
}
