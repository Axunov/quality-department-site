import type { Metadata } from "next";
import { Link } from "@/i18n/routing";
import { portalLocale } from "@/data/portal";

const messages = {
  ru: { title: "Аккредитация временно недоступна", text: "Работа в разделе аккредитации приостановлена.", home: "На главную" },
  uz: { title: "Akkreditatsiya bo‘limi vaqtincha yopiq", text: "Akkreditatsiya bo‘limidagi ishlar vaqtincha to‘xtatilgan.", home: "Bosh sahifaga" },
  en: { title: "Accreditation is temporarily unavailable", text: "The accreditation section is currently paused.", home: "Back to the home page" },
} as const;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: messages[portalLocale((await params).locale)].title, robots: { index: false, follow: false } };
}

export default async function AccreditationStatus({ params }: Props) {
  const copy = messages[portalLocale((await params).locale)];
  return <main className="container-main pb-16 pt-10 sm:pt-14">
    <section className="campus-banner">
      <h1 className="text-3xl font-black sm:text-5xl">{copy.title}</h1>
      <p className="mt-4 max-w-2xl">{copy.text}</p>
      <Link className="btn-primary mt-6 inline-flex" href="/">{copy.home}</Link>
    </section>
  </main>;
}
