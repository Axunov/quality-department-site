import "server-only";
import type { SupplementLocale } from "./copy";
import { portalPath } from "./portal";

function httpsOrigin(value?: string) {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol === "https:" && !url.username && !url.password) return url.origin;
}

export function supplementPortalTarget(locale: SupplementLocale) {
  return (httpsOrigin(process.env.SUPPLEMENTS_PORTAL_ORIGIN) ?? "") + portalPath(locale);
}

export function supplementBackend() {
  const url = httpsOrigin(process.env.SUPPLEMENTS_SUPABASE_URL);
  const key = process.env.SUPPLEMENTS_SUPABASE_PUBLISHABLE_KEY;
  if (process.env.SUPPLEMENTS_ENABLED !== "true" || !url || !key?.startsWith("sb_publishable_")) return;
  if (url === "https://cnattbgholeiihfhbfzd.supabase.co" || url === httpsOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL)) return;
  return { url, publishableKey: key };
}
