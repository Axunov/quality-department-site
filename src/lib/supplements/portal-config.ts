import "server-only";
import type { SupplementLocale } from "./copy";
import { portalPath, portalRoute } from "./portal";

function httpsOrigin(value?: string) {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol === "https:" && !url.username && !url.password) return url.origin;
}

export function supplementPortalTarget(locale: SupplementLocale) {
  return (httpsOrigin(process.env.SUPPLEMENTS_PORTAL_ORIGIN) ?? "") + portalPath(locale);
}

export function supplementPortalLink(locale: SupplementLocale) {
  return httpsOrigin(process.env.SUPPLEMENTS_PORTAL_ORIGIN) ? supplementPortalTarget(locale) : portalRoute();
}

export function supplementBackend() {
  const siteUrl = httpsOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const url = httpsOrigin(process.env.FACULTY_EVALUATION_SUPABASE_URL) ?? siteUrl;
  const key = process.env.FACULTY_EVALUATION_SUPABASE_PUBLISHABLE_KEY ??
    (url === siteUrl ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY : undefined);
  if (!url || !key || process.env.FACULTY_EVALUATION_ENABLED === "0") return;
  if (key.startsWith("sb_publishable_")) return { url, publishableKey:key };
  try {
    if (JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "anon")
      return { url, publishableKey:key };
  } catch { /* A missing or malformed publishable key leaves the cabinet closed. */ }
}
