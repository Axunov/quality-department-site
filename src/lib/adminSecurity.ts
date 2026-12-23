import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function requireAdminMfa() {
  // Defense in depth for route handlers even if the proxy is bypassed.
  const requestHeaders = await headers();
  if (requestHeaders.get("sec-fetch-site") === "cross-site") return null;
  const origin = requestHeaders.get("origin");
  const host = requestHeaders.get("host");
  if (origin !== null && requestHeaders.get("sec-fetch-site") !== "same-origin") {
    try {
      const parsed = new URL(origin);
      if (parsed.host !== host || (process.env.NODE_ENV === "production" && parsed.protocol !== "https:")) return null;
    } catch { return null; }
  }
  const supabase = await createClient();
  const [{ data: { user } }, { data: assurance }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (!user || user.app_metadata?.role !== "admin" || assurance?.currentLevel !== "aal2") return null;
  return { supabase, user };
}
