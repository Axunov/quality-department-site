import type { Metadata } from "next";
import { supplementLocale } from "@/lib/supplements/portal";
import { rankingBackend } from "@/lib/faculty-ranking/config";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import { TeacherEvidenceWorkspace } from "../evidence-workspace";
export const metadata: Metadata={robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function TeacherRankingPage({params}:{params:Promise<{locale:string}>}){
 const locale=supplementLocale((await params).locale);
 return <main className="ranking-main">{rankingBackend()?<TeacherEvidenceWorkspace locale={locale}/>:<p>{rankingCopy[locale].unavailable}</p>}</main>;
}
