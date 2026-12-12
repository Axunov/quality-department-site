import type { Metadata } from "next";
import { rankingBackend } from "@/lib/faculty-ranking/config";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import { supplementLocale } from "@/lib/supplements/portal";
import { rankingStyles, portalUi } from "@/components/portals/styles";
import { StaffSignIn } from "./sign-in";

export const metadata: Metadata = {robots:{index:false,follow:false}};
export default async function StaffLogin({params}:{params:Promise<{locale:string}>}) {
  const locale=supplementLocale((await params).locale);
  const t=rankingCopy[locale];
  return <main className={rankingStyles.main}>
    <section className={`${portalUi.panel} max-w-lg`}>
      <h1 className={portalUi.heading}>{t.staffWorkspace}</h1>
      {rankingBackend() ? <StaffSignIn locale={locale} /> : <p>{t.unavailable}</p>}
    </section>
  </main>;
}
