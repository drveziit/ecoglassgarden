"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.error?.message || "Invalid credentials.");
        setLoading(false);
        return;
      }
      router.push("/admin/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4 py-12"
      style={{ backgroundColor: "var(--bg-forest-abyss)" }}
    >
      <div className="surface-card w-full max-w-md rounded-2xl p-8">
        <div className="flex flex-col items-center text-center">
          <img src="/images/logo.png" alt="EcoGlass Garden" className="h-12 w-auto" />
          <h1
            className="font-display mt-3 text-3xl font-semibold"
            style={{ color: "var(--text-natural-ivory)" }}
          >
            EcoGlass Garden Admin
          </h1>
          <p className="mt-1 text-xs" style={{ color: "var(--text-mist-grey)" }}>
            Private single-administrator portal · Public registration disabled
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-xs font-semibold uppercase tracking-wider">
              Administrator Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@ecoglassgarden.in"
              className="mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-forest-abyss)",
                color: "var(--text-natural-ivory)",
                border: "1px solid var(--border-subtle)",
              }}
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold uppercase tracking-wider">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="mt-1.5 w-full rounded-lg px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-forest-abyss)",
                color: "var(--text-natural-ivory)",
                border: "1px solid var(--border-subtle)",
              }}
            />
          </div>

          {error ? (
            <div
              className="rounded-lg px-3.5 py-2.5 text-xs text-red-200"
              style={{ backgroundColor: "rgba(185, 28, 28, 0.25)", border: "1px solid rgba(248, 113, 113, 0.45)" }}
              role="alert"
            >
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span>{loading ? "Verifying..." : "Sign In"}</span>
          </button>
        </form>

        <div className="mt-6 text-center text-xs" style={{ color: "var(--text-mist-grey)" }}>
          <Link href="/" className="hover:underline">
            &larr; Return to Public Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
