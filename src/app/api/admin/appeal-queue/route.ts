import { NextRequest, NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/adminSecurity";
import { createAdminClient } from "@/lib/supabase/admin";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const statuses = new Set(["submitted","registered","assigned","in_review","clarification","answered","completed","rejected","cancelled"]);
const closed = new Set(["completed","rejected","cancelled"]);
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET() {
  if (!await requireAdminMfa()) return reply({ error: "session" }, 403);
  const directory = createAdminClient().auth.admin;
  const staff: { id: string; label: string }[] = [];
  const perPage = 200;
  for (let page = 1; ; page++) {
    const { data, error } = await directory.listUsers({ page, perPage });
    if (error) return reply({ error: "directory" }, 503);
    for (const user of data.users) {
      if (user.app_metadata?.role === "admin") {
        const name = user.user_metadata?.full_name;
        staff.push({ id: user.id, label: typeof name === "string" && name.trim() ? name.trim() : user.email ?? user.id });
      }
    }
    if (!data.nextPage || data.nextPage <= page || data.users.length < perPage) break;
  }
  return reply({ staff: staff.sort((a,b) => a.label.localeCompare(b.label)) });
}

export async function PATCH(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return reply({ error: "session" }, 403);
  const auth = await requireAdminMfa();
  if (!auth) return reply({ error: "session" }, 403);
  const input = await request.json().catch(() => null);
  const { id, assignedTo, dueDate, status, expected } = input ?? {};
  if (typeof id !== "string" || !uuid.test(id) || typeof status !== "string" || !statuses.has(status) ||
      (assignedTo !== "" && (typeof assignedTo !== "string" || !uuid.test(assignedTo))) ||
      typeof dueDate !== "string" || typeof expected !== "string" || !Number.isFinite(Date.parse(expected))) {
    return reply({ error: "invalid" }, 400);
  }
  const due = dueDate ? new Date(dueDate + "T23:59:59.999+05:00") : null;
  if (due && (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || Number.isNaN(+due) ||
      new Date(+due + 18000000).toISOString().slice(0, 10) !== dueDate)) return reply({ error: "invalid" }, 400);

  const { data: current, error: readError } = await auth.supabase.from("student_appeals")
    .select("closed_at,assigned_to").eq("id", id).eq("updated_at", expected).maybeSingle();
  if (readError) return reply({ error: "save" }, 503);
  if (!current) return reply({ error: "stale" }, 409);

  if (assignedTo && assignedTo !== current.assigned_to) {
    const { data, error } = await createAdminClient().auth.admin.getUserById(assignedTo);
    if (error || data.user?.app_metadata?.role !== "admin") return reply({ error: "invalid" }, 400);
  }
  const { data, error } = await auth.supabase.from("student_appeals").update({
    status, assigned_to: assignedTo || null, due_at: due?.toISOString() ?? null,
    closed_at: closed.has(status) ? current.closed_at ?? new Date().toISOString() : null,
  }).eq("id", id).eq("updated_at", expected)
    .select("status,assigned_to,due_at,closed_at,updated_at").maybeSingle();
  if (error) return reply({ error: "save" }, 503);
  if (!data) return reply({ error: "stale" }, 409);
  return reply({ appeal: data });
}
