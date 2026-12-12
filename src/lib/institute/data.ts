import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Staff, Students } from "./types";

export async function activeInstituteSnapshot(db:ReturnType<typeof createAdminClient>,kind:"students"|"staff"){
 const {data,error}=await db.from("institute_analytics_publications").select("snapshot_id").eq("kind",kind).order("id",{ascending:false}).limit(1).maybeSingle();
 const rows=db.from("institute_analytics_snapshots").select("id,payload,as_of").eq("kind",kind);
 // On an environment awaiting the additive migration, keep public charts on
 // the last saved aggregate; changes are made only by the protected RPC.
 if(error && !["42P01","PGRST205"].includes(error.code))throw error;
 if(data)return rows.eq("id",data.snapshot_id).maybeSingle();
 return rows.order("as_of",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle();
}

export const instituteAnalyticsTag = "public-institute-analytics";

const loadPublicSnapshot = unstable_cache(async (kind: "students" | "staff") => {
  const db = createAdminClient();
  const current = await activeInstituteSnapshot(db, kind);
  if (current.error) throw current.error;
  const date = current.data?.as_of;
  const previous = date ? await db.from("institute_analytics_snapshots").select("payload")
    .eq("kind", kind).lt("as_of", date).order("as_of", { ascending: false })
    .order("id", { ascending: false }).limit(1).maybeSingle() : null;
  return { current: current.data?.payload ?? null, previous: previous?.data?.payload ?? null };
}, ["public-institute-snapshot"], { revalidate: 120, tags: [instituteAnalyticsTag] });

export async function instituteSnapshots() {
  const [students, staff] = await Promise.allSettled([loadPublicSnapshot("students"), loadPublicSnapshot("staff")]);
  const studentData = students.status === "fulfilled" ? students.value : null;
  const staffData = staff.status === "fulfilled" ? staff.value : null;
  return {
    students: (studentData?.current ?? null) as Students | null,
    previousStudents: (studentData?.previous ?? null) as Students | null,
    staff: (staffData?.current ?? null) as Staff | null,
    previousStaff: (staffData?.previous ?? null) as Staff | null,
    error: !studentData || !staffData,
  };
}
