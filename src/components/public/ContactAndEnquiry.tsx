"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import gsap from "gsap";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  MapPin,
  MessageCircle,
  Paperclip,
  Phone,
  X,
} from "lucide-react";
import { ensureGsapRegistered } from "@/components/motion/MotionProvider";
import type { BusinessInfoContent, Category, ContactContent } from "@/lib/types";
import { buildWhatsAppUrl, CUSTOMER_UPLOAD_MAX_BYTES } from "@/lib/validation";

interface ContactAndEnquiryProps {
  categories: Category[];
  contact: ContactContent;
  businessInfo: BusinessInfoContent;
}

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

export function ContactAndEnquiry({
  categories,
  contact,
  businessInfo,
}: ContactAndEnquiryProps) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [message, setMessage] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const sec = sectionRef.current;
    if (!sec) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    ensureGsapRegistered();

    const ctx = gsap.context(() => {
      gsap.from(sec.querySelectorAll("[data-contact-reveal]"), {
        y: 18,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: sec,
          start: "top 82%",
          once: true,
        },
      });
    }, sec);

    return () => ctx.revert();
  }, []);

  const [submitState, setSubmitState] = useState<
    | { phase: "idle" }
    | { phase: "submitted_bg"; hasFile: boolean }
    | { phase: "confirmed"; referenceCode: string; message: string }
  >({ phase: "idle" });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const submissionSeqRef = useRef(0);
  const inFlightCountRef = useRef(0);

  // Warn only if user attempts to close tab while a background upload/save is still in-flight
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (inFlightCountRef.current > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const resetConfirmedIfEditing = () => {
    if (submitState.phase === "confirmed") {
      setSubmitState({ phase: "idle" });
    }
  };

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ categoryId?: string; productName?: string }>).detail;
      if (detail?.categoryId) setCategoryId(detail.categoryId);
      if (detail?.productName) {
        setMessage((prev) =>
          prev.trim().length > 0
            ? prev
            : `I am interested in "${detail.productName}". Please share details and quotation.`,
        );
      }
    };
    window.addEventListener("ecoglass:prefill-enquiry", handler);
    return () => window.removeEventListener("ecoglass:prefill-enquiry", handler);
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type.toLowerCase())) {
      setFileError("Choose a JPG, PNG, or WebP image");
      setSelectedFile(null);
      e.target.value = "";
      return;
    }
    if (file.size > CUSTOMER_UPLOAD_MAX_BYTES) {
      setFileError("Reference image must be 5 MB or smaller");
      setSelectedFile(null);
      e.target.value = "";
      return;
    }
    setSelectedFile(file);
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitState.phase === "submitted_bg") return;
    setFormError(null);
    setFieldErrors({});
    setFileError(null);

    const localErrs: Record<string, string> = {};
    if (fullName.trim().length < 2) localErrs.fullName = "Enter your full name";
    if (phone.trim().length < 8) localErrs.phone = "Enter a valid phone or WhatsApp number";
    if (!categoryId) localErrs.categoryId = "Choose a category";
    if (message.trim().length < 10) {
      localErrs.message = "Share at least 10 characters about your space or requirement";
    }
    if (!consentAccepted) {
      localErrs.consentAccepted = "Confirm the privacy notice before sending";
    }

    if (Object.keys(localErrs).length > 0) {
      setFieldErrors(localErrs);
      return;
    }

    // Snapshot payload so background processing is completely decoupled from form state
    const snapshot = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      categoryId,
      message: message.trim(),
      websiteHoneypot,
      file: selectedFile,
    };
    const seq = ++submissionSeqRef.current;

    // Optimistic lazy submit: show "Submitted" immediately at 0ms while running in background
    setSubmitState({ phase: "submitted_bg", hasFile: Boolean(snapshot.file) });
    setFullName("");
    setPhone("");
    setMessage("");
    setSelectedFile(null);
    setConsentAccepted(false);
    if (fileInputRef.current) fileInputRef.current.value = "";

    const restoreOnFailure = (errMessage: string, opts?: { fileErr?: string; fields?: Record<string, string> }) => {
      if (submissionSeqRef.current !== seq) return;
      setFullName(snapshot.fullName);
      setPhone(snapshot.phone);
      setCategoryId(snapshot.categoryId);
      setMessage(snapshot.message);
      setSelectedFile(snapshot.file);
      setConsentAccepted(true);
      setSubmitState({ phase: "idle" });
      if (opts?.fields) setFieldErrors(opts.fields);
      if (opts?.fileErr) setFileError(opts.fileErr);
      setFormError(errMessage);
    };

    inFlightCountRef.current += 1;

    // Run upload + enquiry persistence asynchronously in the background
    void (async () => {
      try {
        let uploadIntentId: string | null = null;

        // Two-step secure signed upload for optional private customer reference image (TDD §7.3)
        if (snapshot.file) {
          const intentRes = await fetch("/api/enquiries/upload-intents", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fileName: snapshot.file.name,
              contentType: snapshot.file.type,
              fileSize: snapshot.file.size,
            }),
          });
          const intentJson = await intentRes.json();
          if (!intentRes.ok || !intentJson.success) {
            restoreOnFailure("Background image upload could not start. Your details have been restored — try again.", {
              fileErr: intentJson?.error?.message || "Could not prepare image upload — please try again",
            });
            return;
          }

          const uploadUrl: string = intentJson.data.uploadUrl;
          const putRes = await fetch(uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": snapshot.file.type },
            body: snapshot.file,
          });
          if (!putRes.ok) {
            const putErr = await putRes.json().catch(() => null);
            restoreOnFailure("Reference image upload failed. Your details have been restored — retry or remove the photo.", {
              fileErr:
                putErr?.error?.message ||
                "Reference image upload failed — retry or remove the file",
            });
            return;
          }
          uploadIntentId = intentJson.data.uploadIntentId;
        }

        const res = await fetch("/api/enquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: true,
          body: JSON.stringify({
            fullName: snapshot.fullName,
            phone: snapshot.phone,
            categoryId: snapshot.categoryId,
            message: snapshot.message,
            uploadIntentId,
            consentAccepted: true,
            websiteHoneypot: snapshot.websiteHoneypot,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          restoreOnFailure(
            data?.error?.message || "Could not save enquiry. Your details have been restored — check the highlighted fields.",
            { fields: data?.error?.fields },
          );
          return;
        }

        if (submissionSeqRef.current === seq) {
          setSubmitState({
            phase: "confirmed",
            referenceCode: data.data.referenceCode,
            message: data.message,
          });
        }
      } catch {
        restoreOnFailure(
          "Network error while saving in background. Your message has been restored — retry or message us on WhatsApp.",
        );
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
      }
    })();
  };

  const whatsappHref = buildWhatsAppUrl(contact.whatsappNumber);
  const telHref = `tel:${contact.phoneDisplay.replace(/[^\d+]/g, "")}`;

  return (
    <section
      ref={sectionRef}
      id="contact"
      className="py-24"
      style={{ backgroundColor: "var(--bg-forest-abyss)" }}
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-16">
          {/* LEFT: Studio Consultation Desk (One quiet image moment + Hairline contact ledger) */}
          <div data-contact-reveal className="lg:col-span-5">
            <p className="text-sm font-normal" style={{ color: "var(--accent-aquatic-sage)" }}>
              Studio enquiry
            </p>
            <h2
              className="font-display mt-3 text-4xl font-medium leading-[1.1] tracking-[-0.02em] sm:text-[44px]"
              style={{ color: "var(--text-natural-ivory)" }}
            >
              Plan your aquarium with our Howrah &amp; Kolkata studio
            </h2>
            <p
              className="mt-4 text-sm leading-6"
              style={{ color: "var(--text-mist-grey)" }}
            >
              {contact.enquiryNote}
            </p>

            {/* Single Grounded Product Moment: Quiet glimpse of EcoGlass Garden's studio builds */}
            <div
              className="relative mt-8 aspect-[16/9] w-full overflow-hidden rounded-xl"
              style={{ border: "1px solid rgba(243, 239, 230, 0.08)" }}
            >
              <img
                src={contact.studioPhotoPath?.trim() || "/images/showcase/studio-trio.jpg"}
                alt="EcoGlass Garden handcrafted cylindrical, rectangular, and paludarium setups"
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, rgba(6, 25, 27, 0.72) 0%, rgba(6, 25, 27, 0.08) 52%, rgba(6, 25, 27, 0) 100%)",
                }}
              />
              <p
                className="absolute bottom-3 left-4 text-xs font-normal"
                style={{ color: "rgba(243, 239, 230, 0.86)" }}
              >
                {contact.studioPhotoCaption?.trim() || "Built to order — no mass-retail stock"}
              </p>
            </div>

            {/* Signature Studio Ledger: Hairline-ruled rows, aligned 16px 1.5-stroke icons, tabular numbers */}
            <div className="mt-8 divide-y divide-[#f3efe6]/[0.08] border-y border-[#f3efe6]/[0.08]">
              {/* WhatsApp Row (Accent dot marks fastest direct channel without shouting) */}
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className={`group flex items-center justify-between gap-4 py-4 transition-colors duration-150 ${EASE} hover:bg-[#f3efe6]/[0.025] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7eb5a0]/40`}
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex w-5 justify-center">
                    <MessageCircle
                      className="h-4 w-4 text-[var(--text-mist-grey)] transition-colors duration-150 group-hover:text-[var(--text-natural-ivory)]"
                      strokeWidth={1.5}
                    />
                  </span>
                  <span className="w-24 text-sm text-[var(--text-mist-grey)]">
                    WhatsApp
                  </span>
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--text-natural-ivory)]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: "var(--accent-aquatic-sage)" }}
                    />
                    <span>Message the studio</span>
                  </span>
                </div>
                <ArrowUpRight
                  className={`h-4 w-4 shrink-0 text-[var(--text-mist-grey)] transition-[transform,color] duration-150 ${EASE} group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--text-natural-ivory)]`}
                  strokeWidth={1.5}
                />
              </a>

              {/* Telephone Row */}
              <a
                href={telHref}
                className={`group flex items-center justify-between gap-4 py-4 transition-colors duration-150 ${EASE} hover:bg-[#f3efe6]/[0.025] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7eb5a0]/40`}
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex w-5 justify-center">
                    <Phone
                      className="h-4 w-4 text-[var(--text-mist-grey)] transition-colors duration-150 group-hover:text-[var(--text-natural-ivory)]"
                      strokeWidth={1.5}
                    />
                  </span>
                  <span className="w-24 text-sm text-[var(--text-mist-grey)]">
                    Telephone
                  </span>
                  <span className="text-sm font-medium tabular-nums text-[var(--text-natural-ivory)]">
                    {contact.phoneDisplay}
                  </span>
                </div>
                <ArrowUpRight
                  className={`h-4 w-4 shrink-0 text-[var(--text-mist-grey)] transition-[transform,color] duration-150 ${EASE} group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--text-natural-ivory)]`}
                  strokeWidth={1.5}
                />
              </a>

              {/* Location Row */}
              <div className="flex items-start gap-3 py-4">
                <span className="mt-0.5 inline-flex w-5 justify-center">
                  <MapPin
                    className="h-4 w-4 text-[var(--text-mist-grey)]"
                    strokeWidth={1.5}
                  />
                </span>
                <span className="w-24 shrink-0 text-sm text-[var(--text-mist-grey)]">
                  Service area
                </span>
                <span className="text-sm text-[var(--text-natural-ivory)]">
                  {contact.location}
                </span>
              </div>

              {/* Hours Row */}
              <div className="flex items-start gap-3 py-4">
                <span className="mt-0.5 inline-flex w-5 justify-center">
                  <Clock
                    className="h-4 w-4 text-[var(--text-mist-grey)]"
                    strokeWidth={1.5}
                  />
                </span>
                <span className="w-24 shrink-0 text-sm text-[var(--text-mist-grey)]">
                  Hours
                </span>
                <span className="text-sm tabular-nums text-[var(--text-natural-ivory)]">
                  {contact.hours}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT: Quiet Raised Consultation Form (16px outer radius -> 8px nested controls) */}
          <div data-contact-reveal id="enquiry" className="lg:col-span-7">
            <div
              className="rounded-2xl p-6 sm:p-8"
              style={{
                backgroundColor: "var(--bg-deep-moss)",
                border: "1px solid rgba(243, 239, 230, 0.08)",
              }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3
                  className="font-display text-3xl font-medium leading-tight tracking-[-0.015em]"
                  style={{ color: "var(--text-natural-ivory)" }}
                >
                  Send a project brief
                </h3>
                <span className="text-xs" style={{ color: "rgba(166, 184, 179, 0.74)" }}>
                  Saved privately · Replied directly
                </span>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
                  {/* Honeypot field hidden from human visitors */}
                  <div className="hidden" aria-hidden="true">
                    <label htmlFor="websiteHoneypot">Leave blank</label>
                    <input
                      id="websiteHoneypot"
                      name="websiteHoneypot"
                      tabIndex={-1}
                      autoComplete="off"
                      value={websiteHoneypot}
                      onChange={(e) => setWebsiteHoneypot(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="fullName"
                        className="block text-sm font-normal"
                        style={{ color: "var(--text-natural-ivory)" }}
                      >
                        Your name
                      </label>
                      <input
                        id="fullName"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => {
                          resetConfirmedIfEditing();
                          setFullName(e.target.value);
                        }}
                        placeholder="Aarav Sen"
                        className={`mt-2 h-11 w-full rounded-lg px-4 text-sm placeholder:text-[#a6b8b3]/45 transition-colors duration-150 ${EASE} focus:outline-none focus:ring-2 focus:ring-[#7eb5a0]/35`}
                        style={{
                          backgroundColor: "#081d1f",
                          color: "var(--text-natural-ivory)",
                          border: `1px solid ${fieldErrors.fullName ? "#e5484d" : "rgba(243, 239, 230, 0.10)"}`,
                        }}
                      />
                      {fieldErrors.fullName ? (
                        <p className="mt-2 text-xs" style={{ color: "#e5484d" }}>
                          {fieldErrors.fullName}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label
                        htmlFor="phone"
                        className="block text-sm font-normal"
                        style={{ color: "var(--text-natural-ivory)" }}
                      >
                        Phone or WhatsApp
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => {
                          resetConfirmedIfEditing();
                          setPhone(e.target.value);
                        }}
                        placeholder="+91 98300 00000"
                        className={`mt-2 h-11 w-full rounded-lg px-4 text-sm tabular-nums placeholder:text-[#a6b8b3]/45 transition-colors duration-150 ${EASE} focus:outline-none focus:ring-2 focus:ring-[#7eb5a0]/35`}
                        style={{
                          backgroundColor: "#081d1f",
                          color: "var(--text-natural-ivory)",
                          border: `1px solid ${fieldErrors.phone ? "#e5484d" : "rgba(243, 239, 230, 0.10)"}`,
                        }}
                      />
                      {fieldErrors.phone ? (
                        <p className="mt-2 text-xs" style={{ color: "#e5484d" }}>
                          {fieldErrors.phone}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="categoryId"
                      className="block text-sm font-normal"
                      style={{ color: "var(--text-natural-ivory)" }}
                    >
                      What you are enquiring about
                    </label>
                    <div className="relative mt-2">
                      <select
                        id="categoryId"
                        required
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className={`h-11 w-full appearance-none rounded-lg pl-4 pr-10 text-sm transition-colors duration-150 ${EASE} focus:outline-none focus:ring-2 focus:ring-[#7eb5a0]/35`}
                        style={{
                          backgroundColor: "#081d1f",
                          color: "var(--text-natural-ivory)",
                          border: `1px solid ${fieldErrors.categoryId ? "#e5484d" : "rgba(243, 239, 230, 0.10)"}`,
                        }}
                      >
                        {categories.map((cat) => (
                          <option
                            key={cat.id}
                            value={cat.id}
                            className="bg-[#081d1f] text-[#f3efe6]"
                          >
                            {cat.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-mist-grey)]"
                        strokeWidth={1.5}
                      />
                    </div>
                    {fieldErrors.categoryId ? (
                      <p className="mt-2 text-xs" style={{ color: "#e5484d" }}>
                        {fieldErrors.categoryId}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="message"
                      className="block text-sm font-normal"
                      style={{ color: "var(--text-natural-ivory)" }}
                    >
                      Space, size, or species in mind
                    </label>
                    <textarea
                      id="message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => {
                        resetConfirmedIfEditing();
                        setMessage(e.target.value);
                      }}
                      placeholder="Describe tank dimensions, desired fish or plants, or where the tank will sit in your room"
                      className={`mt-2 w-full resize-none rounded-lg px-4 py-3 text-sm leading-6 placeholder:text-[#a6b8b3]/45 transition-colors duration-150 ${EASE} focus:outline-none focus:ring-2 focus:ring-[#7eb5a0]/35`}
                      style={{
                        backgroundColor: "#081d1f",
                        color: "var(--text-natural-ivory)",
                        border: `1px solid ${fieldErrors.message ? "#e5484d" : "rgba(243, 239, 230, 0.10)"}`,
                      }}
                    />
                    {fieldErrors.message ? (
                      <p className="mt-2 text-xs" style={{ color: "#e5484d" }}>
                        {fieldErrors.message}
                      </p>
                    ) : null}
                  </div>

                  {/* Private Reference Image Attachment with Instant Local Thumbnail */}
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <label
                        htmlFor="referenceImage"
                        className="text-sm font-normal"
                        style={{ color: "var(--text-natural-ivory)" }}
                      >
                        Reference photo
                      </label>
                      <span className="text-xs tabular-nums" style={{ color: "rgba(166, 184, 179, 0.72)" }}>
                        Optional · JPG, PNG or WebP up to 5 MB
                      </span>
                    </div>

                    <div
                      className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3"
                      style={{
                        backgroundColor: "#081d1f",
                        border: `1px solid ${fileError ? "#e5484d" : "rgba(243, 239, 230, 0.10)"}`,
                      }}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {previewUrl ? (
                          <img
                            src={previewUrl}
                            alt="Selected private reference preview"
                            className="h-10 w-10 shrink-0 rounded object-cover"
                            style={{ border: "1px solid rgba(243, 239, 230, 0.14)" }}
                          />
                        ) : (
                          <Paperclip
                            className="h-4 w-4 shrink-0"
                            strokeWidth={1.5}
                            style={{ color: "var(--text-mist-grey)" }}
                          />
                        )}
                        <span
                          className="truncate text-sm tabular-nums"
                          style={{ color: selectedFile ? "var(--text-natural-ivory)" : "var(--text-mist-grey)" }}
                        >
                          {selectedFile
                            ? `${selectedFile.name} · ${Math.max(1, Math.round(selectedFile.size / 1024))} KB`
                            : "Attach a room corner or aquascape reference"}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {selectedFile ? (
                          <button
                            type="button"
                            onClick={clearSelectedFile}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors duration-150 ${EASE} hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7eb5a0]/40`}
                            style={{ color: "var(--text-mist-grey)" }}
                            aria-label="Remove attached photo"
                          >
                            <X className="h-4 w-4" strokeWidth={1.5} />
                          </button>
                        ) : null}
                        <label
                          htmlFor="referenceImage"
                          className={`inline-flex h-8 cursor-pointer items-center rounded-md border border-[#f3efe6]/[0.12] bg-[#f3efe6]/[0.06] px-3 text-xs font-medium text-[var(--text-natural-ivory)] transition-colors duration-150 ${EASE} hover:bg-[#f3efe6]/[0.12]`}
                        >
                          {selectedFile ? "Replace" : "Attach image"}
                        </label>
                      </div>

                      <input
                        ref={fileInputRef}
                        id="referenceImage"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                    </div>
                    {fileError ? (
                      <p className="mt-2 text-xs" style={{ color: "#e5484d" }}>
                        {fileError}
                      </p>
                    ) : null}
                  </div>

                  {/* Privacy Consent */}
                  <div className="pt-1">
                    <label
                      className="flex cursor-pointer items-start gap-3 text-xs leading-5"
                      style={{ color: "var(--text-mist-grey)" }}
                    >
                      <span className="relative mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={consentAccepted}
                          onChange={(e) => setConsentAccepted(e.target.checked)}
                          className={`peer h-4 w-4 cursor-pointer appearance-none rounded-[4px] border border-[#f3efe6]/[0.22] bg-[#081d1f] transition-colors duration-150 ${EASE} checked:border-[#7eb5a0] checked:bg-[#1b6663] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7eb5a0]/50`}
                        />
                        <Check
                          aria-hidden="true"
                          className="pointer-events-none absolute h-3 w-3 text-[#f3efe6] opacity-0 transition-opacity duration-150 peer-checked:opacity-100"
                          strokeWidth={2}
                        />
                      </span>
                      <span>
                        I allow EcoGlass Garden to store my details and optional reference image privately to contact me via WhatsApp or phone about this enquiry.
                      </span>
                    </label>
                    {fieldErrors.consentAccepted ? (
                      <p className="mt-2 text-xs" style={{ color: "#e5484d" }}>
                        {fieldErrors.consentAccepted}
                      </p>
                    ) : null}
                  </div>

                  <AnimatePresence>
                    {formError ? (
                      <m.div
                        key="form-error-banner"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="rounded-lg px-4 py-3 text-xs leading-5"
                        style={{
                          backgroundColor: "rgba(229, 72, 77, 0.12)",
                          color: "#f5b5b7",
                          border: "1px solid rgba(229, 72, 77, 0.35)",
                        }}
                        role="alert"
                      >
                        {formError}
                      </m.div>
                    ) : null}
                  </AnimatePresence>

                  {/* Optimistic Lazy Submit Button: shows Submitted immediately at 0ms while saving in background */}
                  <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-3">
                      <m.button
                        type="submit"
                        disabled={submitState.phase !== "idle"}
                        whileTap={submitState.phase === "idle" ? { scale: 0.985 } : undefined}
                        className={`inline-flex h-12 min-w-[152px] items-center justify-center rounded-lg px-6 text-sm font-medium transition-[background-color,border-color,color,opacity] duration-200 ${EASE} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7eb5a0]/60 ${
                          submitState.phase === "idle"
                            ? "bg-[var(--text-natural-ivory)] text-[var(--bg-forest-abyss)] hover:bg-[#e5dfd2]"
                            : "cursor-default border border-[#7eb5a0]/40 bg-[#1b6663]/30 text-[var(--text-natural-ivory)]"
                        }`}
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          {submitState.phase === "idle" ? (
                            <m.span
                              key="btn-idle"
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                            >
                              Send enquiry
                            </m.span>
                          ) : (
                            <m.span
                              key="btn-submitted"
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                              className="inline-flex items-center gap-2"
                            >
                              <Check
                                className="h-4 w-4 text-[var(--accent-aquatic-sage)]"
                                strokeWidth={1.75}
                              />
                              <span>Submitted</span>
                            </m.span>
                          )}
                        </AnimatePresence>
                      </m.button>

                      {submitState.phase === "confirmed" ? (
                        <button
                          type="button"
                          onClick={() => setSubmitState({ phase: "idle" })}
                          className={`inline-flex h-10 items-center rounded-lg border border-[#f3efe6]/[0.12] bg-[#081d1f] px-3.5 text-xs font-medium text-[var(--text-mist-grey)] transition-colors duration-150 ${EASE} hover:text-[var(--text-natural-ivory)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7eb5a0]/40`}
                        >
                          Send another
                        </button>
                      ) : null}
                    </div>

                    <div className="min-h-[20px]" role="status" aria-live="polite">
                      <AnimatePresence mode="wait" initial={false}>
                        {submitState.phase === "idle" ? (
                          <m.p
                            key="status-idle"
                            initial={{ opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -3 }}
                            transition={{ duration: 0.16 }}
                            className="text-xs leading-5"
                            style={{ color: "rgba(166, 184, 179, 0.72)" }}
                          >
                            Replies via WhatsApp or phone
                          </m.p>
                        ) : submitState.phase === "submitted_bg" ? (
                          <m.p
                            key="status-bg"
                            initial={{ opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -3 }}
                            transition={{ duration: 0.16 }}
                            className="inline-flex items-center gap-2 text-xs leading-5"
                            style={{ color: "var(--accent-aquatic-sage)" }}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-aquatic-sage)]" />
                            <span>
                              {submitState.hasFile
                                ? "Uploading photo & saving in background"
                                : "Finalising in background"}
                            </span>
                          </m.p>
                        ) : (
                          <m.p
                            key="status-confirmed"
                            initial={{ opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -3 }}
                            transition={{ duration: 0.18 }}
                            className="text-xs leading-5 tabular-nums"
                            style={{ color: "var(--accent-aquatic-sage)" }}
                          >
                            Saved · {submitState.referenceCode}
                          </m.p>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </form>

              {/* Quiet Privacy Footnote (preserves full PRD privacy notice without card clutter) */}
              <p
                className="mt-6 pt-5 text-xs leading-5"
                style={{
                  borderTop: "1px solid rgba(243, 239, 230, 0.08)",
                  color: "rgba(166, 184, 179, 0.68)",
                }}
              >
                {businessInfo.privacySummary}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
