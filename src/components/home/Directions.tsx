import { accreditationEnabled } from "@/lib/accreditation/availability";
import { SpotlightCard, Reveal } from "@/components/motion/UnifiedMotion";
import { useLocale } from "next-intl";
import { surveyText } from "@/lib/surveyI18n";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

const links = [
  "/monitoring",
  "/accreditation",
  "/documents",
  "/news",
  "/analytics",
  "/appeals",
];

const icons = ["📊", "🏛️", "📄", "📝", "📈", "✉️"];

type DirectionItem = {
  title: string;
  text: string;
};

export function Directions() {
  const currentLocale = useLocale();
  const tr = (text: string) => surveyText(currentLocale, text);

  const t = useTranslations("Directions");
  const items = t.raw("items") as DirectionItem[];

  return (
    <section className="container-main py-14">
      <div className="mb-8">
        <p className="soft-label">{t("label")}</p>
        <h2 className="mt-4 section-title">{t("title")}</h2>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item, index) => (accreditationEnabled || links[index] !== "/accreditation") && (
          <Reveal key={item.title} delayMs={index*60}><SpotlightCard className="qd-bento-card"><Link
            href={links[index]}
            className="block p-7"
          >
            <div className="text-5xl">{icons[index]}</div>
            <h3 className="mt-6 text-2xl font-bold text-slate-900">
              {item.title}
            </h3>
            <p className="mt-4 leading-7 text-slate-600">{item.text}</p>
            <p className="mt-6 font-bold text-blue-700">{tr("Открыть →")}</p>
          </Link></SpotlightCard></Reveal>
        ))}
      </div>
    </section>
  );
}