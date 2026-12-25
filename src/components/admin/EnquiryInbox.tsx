"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Enquiry, OutboxStatus } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/validation";

function formatEnquiryCode(id: string): string {
  return `EG-${id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase()}`;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function statusBadge(status?: OutboxStatus) {
  switch (status) {
    case "sent":
      return {
        label: "WhatsApp Sent",
        color: "#7EB5A0",
        bg: "rgba(27, 102, 99, 0.3)",
        border: "rgba(126, 181, 160, 0.45)",
        Icon: CheckCircle2,
      };
    case "failed":
      return {
        label: "Alert Failed",
        color: "#fca5a5",
        bg: "rgba(185, 28, 28, 0.25)",
        border: "rgba(248, 113, 113, 0.45)",
        Icon: AlertCircle,
      };
    default:
      return {
        label: "Pending Retry",
        color: "#e6c79c",
        bg: "rgba(155, 126, 94, 0.22)",
        border: "rgba(155, 126, 94, 0.5)",
        Icon: Clock,
      };
  }
}

export function EnquiryInbox({ initialEnquiries }: { initialEnquiries: Enquiry[] }) {
  const [enquiries, setEnquiries] = useState<Enquiry[]>(initialEnquiries);
  const [selectedId, setSelectedId] = useState<string | null>(initialEnquiries[0]?.id ?? null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OutboxStatus>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((item) => {
      const notifStatus = item.notification?.status ?? "pending";
      if (statusFilter !== "all" && notifStatus !== statusFilter) return false;
      if (!q) return true;
      const code = formatEnquiryCode(item.id).toLowerCase();
      return (
        item.full_name.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.category_label.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q) ||
        code.includes(q)
      );
    });
  }, [enquiries, search, statusFilter]);

  const selected = useMemo(
    () => enquiries.find((e) => e.id === selectedId) ?? filtered[0] ?? null,
    [enquiries, filtered, selectedId],
  );

  const reload = async () => {
    setRefreshing(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/enquiries", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json?.error?.message || "Failed to refresh enquiry inbox.");
        return;
      }
      setEnquiries(json.data);
      if (json.data.length > 0 && !selectedId) {
        setSelectedId(json.data[0].id);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleRetryNotification = async (enquiry: Enquiry) => {
    setRetryingId(enquiry.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/enquiries/${enquiry.id}/retry`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json?.error?.message || "Unable to retry WhatsApp notification.");
        return;
      }
      await reload();
      const updatedStatus = json.data?.status;
      if (updatedStatus === "sent") {
        setFeedback(`WhatsApp notification delivered for ${formatEnquiryCode(enquiry.id)}.`);
      } else {
        setFeedback(
          `Retry recorded for ${formatEnquiryCode(enquiry.id)} (${json.data?.last_error || "awaiting WhatsApp API configuration"}).`,
        );
      }
    } finally {
      setRetryingId(null);
    }
  };

  const handleDeleteEnquiry = async (enquiry: Enquiry) => {
    const code = formatEnquiryCode(enquiry.id);
    if (
      !window.confirm(
        `Permanently delete enquiry ${code} from ${enquiry.full_name} (and any attached private reference photo)?`,
      )
    ) {
      return;
    }
    setDeletingId(enquiry.id);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/enquiries/${enquiry.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json?.error?.message || "Failed to delete enquiry.");
        return;
      }
      setEnquiries((prev) => prev.filter((item) => item.id !== enquiry.id));
      if (selectedId === enquiry.id) setSelectedId(null);
      setFeedback(`Deleted enquiry ${code} and cleaned up any private attachment.`);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Enquiry Inbox</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-mist-grey)" }}>
            Read-only record of website enquiries, attached reference images, and automated WhatsApp alert delivery.
            Respond directly to customers via WhatsApp or phone call.
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          disabled={refreshing}
          className="btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>{refreshing ? "Refreshing..." : "Refresh Inbox"}</span>
        </button>
      </div>

      {feedback ? (
        <div
          className="rounded-lg px-4 py-2.5 text-xs"
          style={{
            backgroundColor: "rgba(27, 102, 99, 0.28)",
            border: "1px solid var(--accent-aquatic-sage)",
          }}
        >
          {feedback}
        </div>
      ) : null}

      {errorMsg ? (
        <div
          className="rounded-lg px-4 py-2.5 text-xs text-red-200"
          style={{
            backgroundColor: "rgba(185, 28, 28, 0.25)",
            border: "1px solid rgba(248, 113, 113, 0.45)",
          }}
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--text-mist-grey)" }}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, phone, category, or EG code..."
            className="w-full rounded-xl py-2.5 pl-9 pr-3 text-sm"
            style={{
              backgroundColor: "var(--bg-deep-moss)",
              border: "1px solid var(--border-subtle)",
            }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "sent", "pending", "failed"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className="rounded-xl px-3.5 py-2 text-xs font-medium capitalize transition"
              style={{
                backgroundColor:
                  statusFilter === status ? "var(--accent-river-glass)" : "var(--bg-deep-moss)",
                color: "var(--text-natural-ivory)",
                border: `1px solid ${
                  statusFilter === status ? "var(--accent-aquatic-sage)" : "var(--border-subtle)"
                }`,
              }}
            >
              {status === "all" ? `All (${enquiries.length})` : status}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center">
          <p className="font-display text-2xl font-semibold">No enquiries found</p>
          <p className="mt-2 text-sm" style={{ color: "var(--text-mist-grey)" }}>
            {enquiries.length === 0
              ? "Customer enquiries submitted on the public website will appear here automatically alongside WhatsApp alert delivery status."
              : "No enquiries match your current search or notification filter."}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Enquiry List */}
          <div className="space-y-2.5 lg:col-span-5">
            {filtered.map((item) => {
              const badge = statusBadge(item.notification?.status);
              const isSelected = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className="w-full rounded-xl p-4 text-left transition"
                  style={{
                    backgroundColor: isSelected
                      ? "rgba(27, 102, 99, 0.25)"
                      : "var(--bg-deep-moss)",
                    border: `1px solid ${
                      isSelected ? "var(--accent-aquatic-sage)" : "var(--border-subtle)"
                    }`,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{item.full_name}</p>
                      <p className="mt-0.5 text-xs" style={{ color: "var(--text-mist-grey)" }}>
                        {item.phone} · {item.category_label}
                      </p>
                    </div>
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: badge.bg,
                        color: badge.color,
                        border: `1px solid ${badge.border}`,
                      }}
                    >
                      <badge.Icon className="h-3 w-3" />
                      {badge.label}
                    </span>
                  </div>
                  <p
                    className="mt-2 line-clamp-2 text-xs leading-relaxed"
                    style={{ color: "var(--text-mist-grey)" }}
                  >
                    {item.message}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-[11px]" style={{ color: "var(--accent-driftwood)" }}>
                    <span>{formatEnquiryCode(item.id)}</span>
                    <div className="flex items-center gap-2">
                      {item.reference_image_path ? (
                        <span className="inline-flex items-center gap-1" style={{ color: "var(--accent-aquatic-sage)" }}>
                          <ImageIcon className="h-3 w-3" />
                          Photo
                        </span>
                      ) : null}
                      <span>{formatDateTime(item.created_at)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Selected Enquiry Detail */}
          <div className="lg:col-span-7">
            {selected ? (
              <div className="surface-card sticky top-6 space-y-5 rounded-2xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
                  <div>
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: "rgba(155, 126, 94, 0.2)",
                        color: "var(--accent-driftwood)",
                      }}
                    >
                      {formatEnquiryCode(selected.id)}
                    </span>
                    <h2 className="mt-2 font-display text-2xl font-semibold">
                      {selected.full_name}
                    </h2>
                    <p className="mt-1 text-xs" style={{ color: "var(--text-mist-grey)" }}>
                      Submitted {formatDateTime(selected.created_at)} IST · Category:{" "}
                      <span style={{ color: "var(--accent-aquatic-sage)" }}>
                        {selected.category_label}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`tel:${selected.phone}`}
                      className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{selected.phone}</span>
                    </a>
                    <a
                      href={buildWhatsAppUrl(selected.phone, {
                        customMessage: `Hello ${selected.full_name}, thank you for contacting EcoGlass Garden regarding ${selected.category_label} (Ref: ${formatEnquiryCode(selected.id)}). Let us discuss your requirements.`,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Reply on WhatsApp</span>
                      <ExternalLink className="h-3 w-3 opacity-80" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeleteEnquiry(selected)}
                      disabled={deletingId === selected.id}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                      style={{ border: "1px solid rgba(248, 113, 113, 0.25)" }}
                      title="Delete enquiry and any attached private photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{deletingId === selected.id ? "Deleting..." : "Delete"}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--accent-aquatic-sage)" }}>
                    Customer Requirements
                  </h3>
                  <div
                    className="mt-2 whitespace-pre-wrap rounded-xl p-4 text-sm leading-relaxed"
                    style={{
                      backgroundColor: "var(--bg-forest-abyss)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    {selected.message}
                  </div>
                </div>

                {selected.reference_image_signed_url ? (
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--accent-aquatic-sage)" }}>
                        Private Reference Image
                      </h3>
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(selected.reference_image_signed_url ?? null)}
                        className="text-xs underline"
                        style={{ color: "var(--accent-aquatic-sage)" }}
                      >
                        Open full size
                      </button>
                    </div>
                    <div
                      className="mt-2 overflow-hidden rounded-xl p-2"
                      style={{
                        backgroundColor: "var(--bg-forest-abyss)",
                        border: "1px solid var(--border-subtle)",
                      }}
                    >
                      <img
                        src={selected.reference_image_signed_url}
                        alt={`Reference uploaded by ${selected.full_name}`}
                        onClick={() => setLightboxUrl(selected.reference_image_signed_url ?? null)}
                        className="max-h-72 w-full cursor-pointer rounded-lg object-contain"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: "var(--text-mist-grey)" }}>
                    No reference image was attached to this enquiry.
                  </p>
                )}

                {/* WhatsApp Outbox Delivery Audit (TDD §10.4) */}
                <div
                  className="rounded-xl p-4"
                  style={{
                    backgroundColor: "var(--bg-forest-abyss)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--accent-driftwood)" }}>
                        Automated WhatsApp Alert Delivery
                      </p>
                      <p className="mt-1 text-xs" style={{ color: "var(--text-mist-grey)" }}>
                        Status:{" "}
                        <strong style={{ color: "var(--text-natural-ivory)" }}>
                          {selected.notification?.status ?? "pending"}
                        </strong>{" "}
                        · Attempts: {selected.notification?.attempt_count ?? 0}
                        {selected.notification?.sent_at
                          ? ` · Delivered ${formatDateTime(selected.notification.sent_at)}`
                          : ""}
                      </p>
                      {selected.notification?.provider_message_id ? (
                        <p className="mt-0.5 text-[11px]" style={{ color: "var(--text-mist-grey)" }}>
                          Provider ID: <code>{selected.notification.provider_message_id}</code>
                        </p>
                      ) : null}
                      {selected.notification?.last_error ? (
                        <p className="mt-1.5 text-xs text-amber-200">
                          Last note: {selected.notification.last_error}
                        </p>
                      ) : null}
                    </div>
                    {selected.notification?.status !== "sent" ? (
                      <button
                        type="button"
                        onClick={() => handleRetryNotification(selected)}
                        disabled={retryingId === selected.id}
                        className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${retryingId === selected.id ? "animate-spin" : ""}`}
                        />
                        <span>
                          {retryingId === selected.id ? "Retrying..." : "Retry WhatsApp Alert"}
                        </span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {lightboxUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxUrl(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute right-5 top-5 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Close reference image preview"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Full size customer reference"
            className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </div>
  );
}
