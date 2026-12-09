import { NextResponse } from "next/server";
import { allowanceAuth, enabled, origin } from "@/lib/allowance/server";
import { language } from "@/lib/allowance/text";

export async function GET(request: Request) {
  if (!enabled()) return new Response(null, {status:404});
  const query = new URL(request.url).searchParams;
  const locale = language(query.get("lang") ?? "");
  const code = query.get("code");
  const auth = await allowanceAuth();
  const result = code ? await auth.auth.exchangeCodeForSession(code) : null;
  const url = new URL(`/${locale}/allowances`,origin());
  if (!result || result.error) url.searchParams.set("notice","confirmError");
  const response = NextResponse.redirect(url,303);
  response.headers.set("Cache-Control","private, no-store");
  response.headers.set("Referrer-Policy","no-referrer");
  return response;
}
