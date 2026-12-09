import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export const bucket = "allowance-evidence";
export const namespace = "qd-allowance";
export const maxPdf = 3 * 1024 * 1024;
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const enabled = () => Boolean(process.env.ALLOWANCE_PORTAL_ENABLED === "1" &&
  process.env.ALLOWANCE_SUPABASE_URL && process.env.ALLOWANCE_SUPABASE_ANON_KEY &&
  process.env.ALLOWANCE_SUPABASE_SERVICE_ROLE_KEY && process.env.ALLOWANCE_ORIGIN);
export const origin = () => new URL(process.env.ALLOWANCE_ORIGIN!).origin;

export type Role = "pending" | "teacher" | "reviewer" | "secretary" | "accountant" | "admin" | "disabled";
export type Member = { id: string; name: string; department: string; role: Role };
export async function allowanceAuth() {
  const jar = await cookies();
  return createServerClient(process.env.ALLOWANCE_SUPABASE_URL!, process.env.ALLOWANCE_SUPABASE_ANON_KEY!, {
    cookieOptions: { name: namespace, httpOnly: true, secure: origin().startsWith("https:") },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => { try { for (const {name,value,options} of items) jar.set(name,value,options); } catch { /* read-only render */ } },
    },
  });
}
export const allowanceDb = () => createClient(process.env.ALLOWANCE_SUPABASE_URL!, process.env.ALLOWANCE_SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false },
});
export async function allowanceContext() {
  const auth = await allowanceAuth();
  const { data: { user } } = await auth.auth.getUser();
  if (!user?.email_confirmed_at) return { auth, user: null, member: null, mfa: false };
  const { data, error } = await allowanceDb().from("allowance_members").select("id,name,department,role").eq("id",user.id).maybeSingle<Member>();
  if (error) throw new Error("Allowance member lookup failed");
  const { data: assurance } = await auth.auth.mfa.getAuthenticatorAssuranceLevel();
  return { auth, user, member: data, mfa: assurance?.currentLevel === "aal2" };
}
export const isStaff = (role?: Role) => role === "reviewer" || role === "secretary" || role === "accountant" || role === "admin";
