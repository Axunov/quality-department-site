import { NextRequest, NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/adminSecurity";
import { createAdminClient } from "@/lib/supabase/admin";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  if (!await requireAdminMfa()) return NextResponse.json({error:"MFA required"},{status:403});
  const { count } = await createAdminClient().from("student_appeals").select("id",{count:"exact",head:true}).is("admin_seen_at",null);
  return NextResponse.json({unread:count||0},{headers});
}

export async function PATCH(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin || !await requireAdminMfa()) {
    return NextResponse.json({error:"MFA required"},{status:403});
  }
  const { id } = await request.json().catch(() => ({}));
  if (typeof id !== "string") return NextResponse.json({ok:false},{status:400});
  const table = createAdminClient().from("student_appeals");
  const columns = "admin_seen_at,updated_at";
  const update = await table.update({admin_seen_at:new Date().toISOString()}).eq("id",id)
    .is("admin_seen_at",null).select(columns).maybeSingle();
  const { data, error } = update.error || update.data ? update : await table.select(columns).eq("id",id).maybeSingle();
  return NextResponse.json({ok:!error,appeal:data},{status:error?503:200,headers});
}
