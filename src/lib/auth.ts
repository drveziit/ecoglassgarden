import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { AdminSession } from "./types";
import { createSupabaseServerClient, isSupabaseConfigured } from "./supabase";

const LOCAL_COOKIE_NAME = "ecoglass_admin_session";
const LOCAL_SESSION_TTL_SEC = 60 * 60 * 12; // 12 hours

function getLocalSecret(): string {
  return (
    process.env.LOCAL_SESSION_SECRET?.trim() ||
    "ecoglass-garden-dev-only-hmac-secret-replace-in-production"
  );
}

function getLocalAdminCredentials() {
  return {
    email: (process.env.LOCAL_ADMIN_EMAIL?.trim() || "admin@ecoglassgarden.in").toLowerCase(),
    password: process.env.LOCAL_ADMIN_PASSWORD?.trim() || "ecoglass-admin-dev",
  };
}

function signLocalToken(payloadObj: { email: string; role: "admin"; exp: number }): string {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto.createHmac("sha256", getLocalSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyLocalToken(token: string): AdminSession | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", getLocalSecret()).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email?: string;
      role?: string;
      exp?: number;
    };
    if (!parsed.email || parsed.role !== "admin" || !parsed.exp) return null;
    if (Date.now() / 1000 > parsed.exp) return null;
    return { email: parsed.email, role: "admin", mode: "local" };
  } catch {
    return null;
  }
}

/**
 * Verifies the active administrator session on the server (TDD §6.1–§6.3).
 * Strictly verifies app_metadata.role === "admin" in Supabase mode (never user_metadata).
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) return null;
      const appRole = (data.user.app_metadata as Record<string, unknown> | undefined)?.role;
      if (appRole !== "admin") return null;
      return {
        email: data.user.email ?? "admin",
        role: "admin",
        mode: "supabase",
      };
    } catch {
      return null;
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyLocalToken(token);
}

export async function signInAdmin(
  email: string,
  password: string,
): Promise<{ ok: true; session: AdminSession } | { ok: false; status: number; message: string }> {
  const normalizedEmail = email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error || !data.user) {
      return { ok: false, status: 401, message: "Invalid administrator email or password." };
    }
    const appRole = (data.user.app_metadata as Record<string, unknown> | undefined)?.role;
    if (appRole !== "admin") {
      await supabase.auth.signOut();
      return { ok: false, status: 403, message: "This account is not authorised for admin access." };
    }
    return {
      ok: true,
      session: { email: data.user.email ?? normalizedEmail, role: "admin", mode: "supabase" },
    };
  }

  const expected = getLocalAdminCredentials();
  const emailMatches = normalizedEmail === expected.email;
  const pwdA = Buffer.from(password);
  const pwdB = Buffer.from(expected.password);
  const passMatches = pwdA.length === pwdB.length && crypto.timingSafeEqual(pwdA, pwdB);

  if (!emailMatches || !passMatches) {
    return { ok: false, status: 401, message: "Invalid administrator email or password." };
  }

  const exp = Math.floor(Date.now() / 1000) + LOCAL_SESSION_TTL_SEC;
  const token = signLocalToken({ email: expected.email, role: "admin", exp });
  const cookieStore = await cookies();
  cookieStore.set(LOCAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: LOCAL_SESSION_TTL_SEC,
  });

  return { ok: true, session: { email: expected.email, role: "admin", mode: "local" } };
}

export async function signOutAdmin(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return;
  }
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_COOKIE_NAME);
}
