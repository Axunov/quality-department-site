import "server-only";

export function rankingBackend() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !publishableKey || !URL.canParse(url)) return;
  const endpoint = new URL(url);
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) return;
  if (publishableKey.startsWith("sb_publishable_")) return {url:endpoint.origin,publishableKey};
  try {
    const payload = publishableKey.split(".")[1];
    if (payload && JSON.parse(Buffer.from(payload,"base64url").toString()).role === "anon")
      return {url:endpoint.origin,publishableKey};
  } catch { /* Only a public client key can configure this page. */ }
}
