import { describe, expect, it } from "vitest";
import {
  ADMIN_UPLOAD_MAX_BYTES,
  CUSTOMER_UPLOAD_MAX_BYTES,
  buildWhatsAppUrl,
  calculateRetryDelayMinutes,
  detectImageSignature,
  enquirySubmissionSchema,
  normalizePhoneNumber,
  slugify,
  validateUploadMetadata,
} from "../src/lib/validation";
import { formatEnquiryCode } from "../src/lib/whatsapp";

describe("Phone Normalization (TDD §14.2)", () => {
  it("normalizes 10-digit Indian mobile numbers to +91", () => {
    expect(normalizePhoneNumber("9830012345")).toBe("+919830012345");
    expect(normalizePhoneNumber(" 98300-12345 ")).toBe("+919830012345");
    expect(normalizePhoneNumber("09830012345")).toBe("+919830012345");
    expect(normalizePhoneNumber("91 98300 12345")).toBe("+919830012345");
    expect(normalizePhoneNumber("+91 (98300) 12345")).toBe("+919830012345");
  });

  it("supports valid international E.164 numbers", () => {
    expect(normalizePhoneNumber("+44 20 7946 0958")).toBe("+442079460958");
    expect(normalizePhoneNumber("+1-415-555-0199")).toBe("+14155550199");
  });

  it("rejects invalid phone inputs", () => {
    expect(normalizePhoneNumber("")).toBeNull();
    expect(normalizePhoneNumber("12345")).toBeNull();
    expect(normalizePhoneNumber("5123456789")).toBeNull(); // Indian mobile must start 6-9
    expect(normalizePhoneNumber("not-a-phone")).toBeNull();
  });
});

describe("Slug Generation (TDD §14.2)", () => {
  it("creates clean lowercase URL-safe slugs", () => {
    expect(slugify("Bespoke Custom Aquariums")).toBe("bespoke-custom-aquariums");
    expect(slugify("  Live Aquarium Plants & Driftwood!  ")).toBe("live-aquarium-plants-driftwood");
    expect(slugify("Owner's Rimless 3ft Tank")).toBe("owners-rimless-3ft-tank");
  });
});

describe("Enquiry Payload Validation (TDD §14.2)", () => {
  it("accepts a valid enquiry with explicit privacy consent", () => {
    const result = enquirySubmissionSchema.safeParse({
      fullName: "Soumalya Sen",
      phone: "9830012345",
      categoryId: "cat-custom-aquariums",
      message: "Looking for a 3ft rimless planted aquarium with CO2 setup in Howrah.",
      consentAccepted: true,
    });
    expect(result.success).toBe(true);
  });

  it("rejects enquiries missing consent, invalid phone, or too-short message", () => {
    const missingConsent = enquirySubmissionSchema.safeParse({
      fullName: "Soumalya Sen",
      phone: "9830012345",
      categoryId: "cat-custom-aquariums",
      message: "Looking for a 3ft rimless planted aquarium in Howrah.",
      consentAccepted: false,
    });
    expect(missingConsent.success).toBe(false);

    const badPhone = enquirySubmissionSchema.safeParse({
      fullName: "Soumalya Sen",
      phone: "0000",
      categoryId: "cat-custom-aquariums",
      message: "Looking for a 3ft rimless planted aquarium in Howrah.",
      consentAccepted: true,
    });
    expect(badPhone.success).toBe(false);

    const shortMsg = enquirySubmissionSchema.safeParse({
      fullName: "Soumalya Sen",
      phone: "9830012345",
      categoryId: "cat-custom-aquariums",
      message: "Hi",
      consentAccepted: true,
    });
    expect(shortMsg.success).toBe(false);
  });
});

describe("Binary Magic-Byte Image Signature Verification (TDD §7.4 & §14.2)", () => {
  it("detects valid JPEG, PNG, and WebP signatures", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

    expect(detectImageSignature(jpeg)).toBe("image/jpeg");
    expect(detectImageSignature(png)).toBe("image/png");
    expect(detectImageSignature(webp)).toBe("image/webp");
  });

  it("rejects spoofed text/HTML/SVG files claiming to be images", () => {
    const fakeSvg = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    const fakeScript = new TextEncoder().encode("#!/bin/sh\nrm -rf /");
    expect(detectImageSignature(fakeSvg)).toBeNull();
    expect(detectImageSignature(fakeScript)).toBeNull();
    expect(detectImageSignature(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });

  it("enforces allowed MIME types and 5 MB customer / 8 MB admin size limits", () => {
    expect(validateUploadMetadata("image/jpeg", 1024, CUSTOMER_UPLOAD_MAX_BYTES).ok).toBe(true);
    expect(validateUploadMetadata("image/svg+xml", 1024, CUSTOMER_UPLOAD_MAX_BYTES).ok).toBe(false);
    expect(validateUploadMetadata("image/png", CUSTOMER_UPLOAD_MAX_BYTES + 1, CUSTOMER_UPLOAD_MAX_BYTES).ok).toBe(false);
    expect(validateUploadMetadata("image/webp", 7 * 1024 * 1024, ADMIN_UPLOAD_MAX_BYTES).ok).toBe(true);
    expect(validateUploadMetadata("image/webp", ADMIN_UPLOAD_MAX_BYTES + 1, ADMIN_UPLOAD_MAX_BYTES).ok).toBe(false);
  });
});

describe("WhatsApp Click-to-Chat URL & Retry Backoff (TDD §10.4, §10.6, §14.2)", () => {
  it("generates contextual WhatsApp Click-to-Chat links", () => {
    const url = buildWhatsAppUrl("+91 98300 00000", { productName: "Cylindrical Nano Biotope" });
    expect(url).toContain("https://wa.me/919830000000?text=");
    expect(decodeURIComponent(url)).toContain("Cylindrical Nano Biotope");
  });

  it("formats short EG-XXXXXXXX enquiry reference codes", () => {
    expect(formatEnquiryCode("a1b2c3d4-e5f6-7890-1234-567890abcdef")).toBe("EG-A1B2C3D4");
  });

  it("follows TDD §10.4 retry schedule: 0m -> 1m -> 5m -> 15m -> 60m -> exhausted", () => {
    expect(calculateRetryDelayMinutes(0)).toBe(0);
    expect(calculateRetryDelayMinutes(1)).toBe(1);
    expect(calculateRetryDelayMinutes(2)).toBe(5);
    expect(calculateRetryDelayMinutes(3)).toBe(15);
    expect(calculateRetryDelayMinutes(4)).toBe(60);
    expect(calculateRetryDelayMinutes(5)).toBeNull();
  });
});
