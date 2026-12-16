import { surveyText } from "@/lib/surveyI18n";
import type { Metadata } from "next";
import { TeacherShell } from "@/components/portals/shell/TeacherShell";
import { supplementPortalLink } from "@/lib/supplements/portal-config";
import { portalLocale } from "@/data/portal";
import HemisQuiz from "@/components/teacher/HemisQuiz";

export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata> {
  const {locale}=await params;
  const metadata = { title: "Тест по функциям HEMIS" };
  return Object.fromEntries(Object.entries(metadata).map(([key,value]) => [key, surveyText(locale,value)]));
}
export const dynamic = "force-dynamic";

export default async function Page({params}: { params: Promise<{locale:string}> }) {
  const locale = portalLocale((await params).locale);
  return <TeacherShell locale={locale} supplementHref={supplementPortalLink(locale)}><HemisQuiz /></TeacherShell>;
}
