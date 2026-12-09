import { allowanceContext, allowanceDb, bucket, enabled, uuid } from "@/lib/allowance/server";

export async function GET(_request: Request, { params }: { params: Promise<{id:string}> }) {
  const { id } = await params;
  const missing = () => new Response(null,{ status:404, headers:{"Cache-Control":"private, no-store"} });
  if (!enabled() || !uuid.test(id)) return missing();
  const { user, member, mfa } = await allowanceContext();
  const role = member?.role;
  if (!user || (role !== "teacher" && !(mfa && (role === "reviewer" || role === "secretary")))) return missing();
  const db = allowanceDb();
  const { data: file } = await db.from("allowance_files").select("case_id").eq("id",id).maybeSingle();
  if (!file) return missing();
  const { data: item } = await db.from("allowance_cases").select("owner_id,state").eq("id",file.case_id).maybeSingle();
  if (!item || (role === "teacher" ? item.owner_id !== user.id : item.owner_id === user.id || item.state === "draft" || item.state === "returned")) return missing();
  const { data, error } = await db.storage.from(bucket).download(`${file.case_id}/${id}.pdf`);
  if (error || !data) return missing();
  return new Response(data.stream(),{ headers:{
    "Content-Type":"application/octet-stream",
    "Content-Disposition":`attachment; filename="evidence-${id}.pdf"`,
    "Cache-Control":"private, no-store",
    "X-Content-Type-Options":"nosniff",
    "Cross-Origin-Resource-Policy":"same-origin",
  } });
}
