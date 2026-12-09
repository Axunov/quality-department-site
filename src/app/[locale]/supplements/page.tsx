import type { Metadata } from "next";
import { Landmark, Layers3 } from "lucide-react";
import { getSupplementCopy } from "@/lib/supplements/copy";
import { Calculator, Workspace } from "./workspace";
import styles from "./supplements.module.css";

type Props = { params: Promise<{ locale: string }> };
const language = (locale: string) => locale === "en" || locale === "uz" ? locale : "ru";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const copy = getSupplementCopy(language((await params).locale));
  return { title: copy("nav"), description: copy("description") };
}

export default async function SupplementsPage({ params }: Props) {
  const locale = language((await params).locale);
  const copy = getSupplementCopy(locale);
  const configuredUrl = process.env.SUPPLEMENTS_SUPABASE_URL;
  const key = process.env.SUPPLEMENTS_SUPABASE_PUBLISHABLE_KEY;
  const url = configuredUrl && URL.canParse(configuredUrl) ? new URL(configuredUrl) : null;
  const mainUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const currentSiteDatabase = url?.hostname === "cnattbgholeiihfhbfzd.supabase.co"
    || (mainUrl && URL.canParse(mainUrl) && url?.origin === new URL(mainUrl).origin);
  const enabled = process.env.SUPPLEMENTS_ENABLED === "true" && url?.protocol === "https:"
    && !url.username && !url.password && !currentSiteDatabase && key?.startsWith("sb_publishable_");

  return (
    <main className={`container-main ${styles.page}`}>
      <section className={styles.hero}>
        <div>
          <div className={styles.kicker}><Landmark size={17} aria-hidden /> {copy("law")} <span>· {copy("lawDate")}</span></div>
          <h1>{copy("nav")}</h1>
          <p>{copy("description")}</p>
          <div className={styles.heroLinks}>
            <a href={enabled ? "#supplement-account" : "#supplement-calculator"}>{copy(enabled ? "account" : "example")}</a>
            <a href="https://lex.uz/uz/docs/-4662181?otherlang=1" target="_blank" rel="noreferrer">{copy("law")} ↗</a>
          </div>
        </div>
        <aside className={styles.heroRates} aria-label={copy("degree")}>
          <span>{copy("limitPhd")}</span>
          <span>{copy("limitDsc")}</span>
        </aside>
      </section>
      <section className={styles.info}>
        <div><h2><Layers3 size={19} aria-hidden /> {copy("workflow")}</h2><p>{copy("flow")}</p></div>
        <div><p>{copy("titleRule")}</p><p>{copy("sourceRule")}</p></div>
      </section>
      {enabled && url && key
        ? <Workspace locale={locale} url={url.origin} publishableKey={key} />
        : <p className={styles.notice}>{copy("preview")}</p>}
      <Calculator locale={locale} />
    </main>
  );
}
