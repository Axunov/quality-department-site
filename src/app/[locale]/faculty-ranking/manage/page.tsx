import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rankingBackend } from "@/lib/faculty-ranking/config";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import { supplementLocale } from "@/lib/supplements/portal";
import { RankingShell } from "@/components/portals/shell/RankingShell";
import { supplementPortalLink } from "@/lib/supplements/portal-config";
import { RankingWorkspace } from "../workspace";

export const metadata: Metadata = {robots:{index:false,follow:false}};
export const dynamic = "force-dynamic";

export default async function ManageRanking({params}:{params:Promise<{locale:string}>}) {
  const locale=supplementLocale((await params).locale);
  const t=rankingCopy[locale];
  const backend=rankingBackend();
  if(!backend) return <main className="ranking-main"><p>{t.unavailable}</p></main>;
  const client=await createClient();
  const {data:{user}}=await client.auth.getUser();
  if(!user) redirect(`/${locale}/faculty-ranking/manage/login`);
  const {data,error}=await client.rpc("faculty_ranking",{op:"state",p:{}});
  const allowed=data?.role==="admin"||data?.role==="editor";
  return <RankingShell locale={locale} supplementHref={supplementPortalLink(locale)}><main className="ranking-main">
    <h1 className="portal-heading">{t.staffWorkspace}</h1>
    {allowed ? <RankingWorkspace locale={locale} /> :
      <p className="portal-panel" role="alert">{error && error.message!=="access_denied" ? t.unavailable : t.noAccess}</p>}
  </main></RankingShell>;
}
