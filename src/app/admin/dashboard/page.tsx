import React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, FileEdit, FolderTree, Inbox, Package } from "lucide-react";
import {
  getSiteContent,
  listCategories,
  listEnquiriesForAdmin,
  listProducts,
} from "@/lib/repository";
import { isSupabaseConfigured } from "@/lib/supabase";
import { isWhatsAppApiConfigured } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

function formatEnquiryCode(id: string): string {
  return `EG-${id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase()}`;
}

export default async function DashboardOverviewPage() {
  const [categories, products, content, enquiries] = await Promise.all([
    listCategories(true),
    listProducts({ includeUnpublished: true }),
    getSiteContent(),
    listEnquiriesForAdmin(),
  ]);

  const customCoversCount = categories.filter((c) => Boolean(c.image_url?.trim())).length;
  const serviceCount = content.services?.items?.length ?? 5;
  const failedNotifications = enquiries.filter((e) => e.notification?.status === "failed").length;
  const pendingNotifications = enquiries.filter((e) => e.notification?.status === "pending").length;
  const sentNotifications = enquiries.filter((e) => e.notification?.status === "sent").length;

  const stats = [
    {
      label: "Collections (Categories)",
      value: categories.length,
      sub: `${categories.filter((c) => c.is_published).length} visible · ${customCoversCount} custom cover(s)`,
      href: "/admin/dashboard/categories",
      icon: FolderTree,
    },
    {
      label: "Showcase & Products",
      value: products.length,
      sub: `${products.filter((p) => p.is_published).length} published · ${products.filter((p) => p.is_featured).length} featured`,
      href: "/admin/dashboard/products",
      icon: Package,
    },
    {
      label: "Editorial Services",
      value: serviceCount,
      sub: "Hover-reveal rows & studio content",
      href: "/admin/dashboard/content",
      icon: FileEdit,
    },
    {
      label: "Website Enquiries",
      value: enquiries.length,
      sub: `${sentNotifications} WA sent · ${pendingNotifications + failedNotifications} pending/failed`,
      href: "/admin/dashboard/enquiries",
      icon: Inbox,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Dashboard Overview</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-mist-grey)" }}>
            Manage 3D Collections covers, Showcase works, Services, About manifesto, Contact studio details, and customer enquiries.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/dashboard/categories" className="btn-secondary rounded-xl px-3.5 py-2 text-xs font-medium">
            Manage Category Photos
          </Link>
          <Link href="/admin/dashboard/products" className="btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold">
            Add Showcase Work
          </Link>
        </div>
      </div>

      {/* Integration readiness banner */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="surface-card flex items-start gap-3 rounded-xl p-4 text-xs">
          {isSupabaseConfigured() ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          )}
          <div>
            <p className="font-semibold">
              Database &amp; Storage: {isSupabaseConfigured() ? "Supabase Connected (RLS Enforced)" : "Local Preview Store (.local-data)"}
            </p>
            <p className="mt-0.5" style={{ color: "var(--text-mist-grey)" }}>
              {isSupabaseConfigured()
                ? "Live PostgreSQL, Supabase Auth, and Storage buckets (public-assets & enquiry-references)."
                : "Set Supabase credentials in .env.local to switch from local preview store to production PostgreSQL."}
            </p>
          </div>
        </div>

        <div className="surface-card flex items-start gap-3 rounded-xl p-4 text-xs">
          {isWhatsAppApiConfigured() ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          )}
          <div>
            <p className="font-semibold">
              WhatsApp Cloud API: {isWhatsAppApiConfigured() ? "Active" : "Pending Meta Onboarding"}
            </p>
            <p className="mt-0.5" style={{ color: "var(--text-mist-grey)" }}>
              {isWhatsAppApiConfigured()
                ? "Automated enquiry alerts are active via Meta WhatsApp Business Platform."
                : "Customer click-to-chat works now; website enquiries are safely stored in Supabase and queued in the outbox."}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Link key={s.label} href={s.href} className="surface-card rounded-2xl p-5 transition-colors hover:border-[#7eb5a0]/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium" style={{ color: "var(--text-mist-grey)" }}>
                  {s.label}
                </span>
                <Icon className="h-4 w-4" style={{ color: "var(--accent-aquatic-sage)" }} />
              </div>
              <p className="font-display mt-2 text-4xl font-semibold tabular-nums">{s.value}</p>
              <p className="mt-1 text-xs" style={{ color: "var(--text-mist-grey)" }}>
                {s.sub}
              </p>
            </Link>
          );
        })}
      </div>

      <div className="surface-card rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold">Recent Website Enquiries</h2>
          <Link href="/admin/dashboard/enquiries" className="text-xs font-medium" style={{ color: "var(--accent-aquatic-sage)" }}>
            Open full inbox &rarr;
          </Link>
        </div>

        {enquiries.length === 0 ? (
          <p className="mt-4 text-sm" style={{ color: "var(--text-mist-grey)" }}>
            No website enquiries received yet. Submit an enquiry from the public homepage to verify the end-to-end inbox and outbox flow.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#7eb5a0]/[0.16]">
            {enquiries.slice(0, 5).map((enq) => (
              <div key={enq.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {enq.full_name}{" "}
                    <span className="text-xs font-normal" style={{ color: "var(--accent-aquatic-sage)" }}>
                      · {enq.category_label}
                    </span>
                    <span className="ml-2 font-mono text-[11px] font-normal tabular-nums opacity-70">
                      {formatEnquiryCode(enq.id)}
                    </span>
                  </p>
                  <p className="line-clamp-1 text-xs" style={{ color: "var(--text-mist-grey)" }}>
                    {enq.message}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-xs">
                  <span className="tabular-nums" style={{ color: "var(--text-mist-grey)" }}>
                    {enq.phone}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor:
                        enq.notification?.status === "sent"
                          ? "rgba(16, 185, 129, 0.16)"
                          : enq.notification?.status === "failed"
                            ? "rgba(239, 68, 68, 0.16)"
                            : "rgba(245, 158, 11, 0.16)",
                      color:
                        enq.notification?.status === "sent"
                          ? "#6ee7b7"
                          : enq.notification?.status === "failed"
                            ? "#fca5a5"
                            : "#fcd34d",
                    }}
                  >
                    WA: {enq.notification?.status ?? "pending"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
