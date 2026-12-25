"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ExternalLink,
  FileEdit,
  FolderTree,
  Inbox,
  LayoutDashboard,
  LogOut,
  Package,
} from "lucide-react";
import type { AdminSession } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/dashboard/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/dashboard/products", label: "Showcase & Products", icon: Package },
  { href: "/admin/dashboard/content", label: "Website Content", icon: FileEdit },
  { href: "/admin/dashboard/enquiries", label: "Enquiry Inbox", icon: Inbox },
];

export function Sidebar({ session }: { session: AdminSession }) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <aside
      className="flex w-full flex-col justify-between p-4 lg:min-h-screen lg:w-64 lg:shrink-0"
      style={{
        backgroundColor: "var(--bg-deep-moss)",
        borderRight: "1px solid var(--border-subtle)",
      }}
    >
      <div>
        <div className="flex items-center gap-3 px-2 py-2">
          <img src="/images/logo.png" alt="EcoGlass Garden" className="h-8 w-auto" />
          <div>
            <p className="font-display text-lg font-semibold leading-tight">EcoGlass Admin</p>
            <p className="text-[11px]" style={{ color: "var(--accent-aquatic-sage)" }}>
              {session.mode === "supabase" ? "Supabase Production" : "Local Dev Mode"}
            </p>
          </div>
        </div>

        <nav className="mt-5 space-y-1" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin/dashboard"
                ? pathname === item.href
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                style={{
                  backgroundColor: active ? "var(--accent-river-glass)" : "transparent",
                  color: active ? "var(--text-natural-ivory)" : "var(--text-mist-grey)",
                }}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 space-y-2 pt-4" style={{ borderTop: "1px solid var(--border-subtle)" }}>
        <p className="truncate px-2 text-[11px]" style={{ color: "var(--text-mist-grey)" }}>
          Signed in: {session.email}
        </p>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>View Public Site</span>
        </a>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/10"
          style={{ border: "1px solid rgba(248, 113, 113, 0.25)" }}
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
