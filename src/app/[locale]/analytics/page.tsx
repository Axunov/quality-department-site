import { ArrowDown, ArrowUpRight, BookOpen, Database, GraduationCap, Presentation } from "lucide-react";
import { Link } from "@/i18n/routing";
import { analyticsCopy, analyticsLanguage, instituteNumberLocale, snapshotDate } from "@/lib/institute/copy";
import { AnalyticsComparison } from "@/components/institute/AnalyticsComparison";
import { instituteSnapshots, instituteSummaryHistory } from "@/lib/institute/data";
import { StaffCharts, StudentCharts } from "@/components/institute/InstituteCharts";
import styles from "./analytics.module.css";

export const dynamic = "force-dynamic";

const localCopy = {
  ru: { source: "Данные HEMIS", sections: "Разделы аналитики", students: "Студенты", staff: "Преподаватели" },
  uz: { source: "Ma’lumot manbasi HEMIS", sections: "Tahlil boʻlimlari", students: "Talabalar", staff: "Oʻqituvchilar" },
  en: { source: "Data source HEMIS", sections: "Analytics sections", students: "Students", staff: "Teaching staff" },
};

export default async function AnalyticsPage({ params }: { params: Promise<{ locale: string }> }) {
  const lang = analyticsLanguage((await params).locale);
  const t = analyticsCopy[lang];
  const labels = localCopy[lang];
  const [{ students, staff, previousStudents, previousStaff, error }, history] = await Promise.all([instituteSnapshots(), instituteSummaryHistory()]);
  const number = new Intl.NumberFormat(instituteNumberLocale(lang));
  const summaries = [
    { id: "students", label: t.total, data: students, Icon: GraduationCap },
    { id: "staff", label: t.staffTotal, data: staff, Icon: Presentation },
  ].filter(item => item.data !== null);

  return <main className={`container-main ${styles.dashboard}`}>
    <header className={styles.hero}>
      <div className={styles.intro}>
        <div className={styles.source}><Database size={16} aria-hidden />{labels.source}</div>
        <h1>{t.title}</h1>
        <p>{t.lead}</p>
      </div>
      {summaries.length > 0 && <div className={styles.overview} data-count={summaries.length}>
        {summaries.map(({ id, label, data, Icon }) => data && (
          <a href={`#${id}`} className={styles.headlineMetric} data-kind={id} key={id}>
            <span className={styles.metricIcon}><Icon size={22} aria-hidden /><ArrowDown size={17} aria-hidden /></span>
            <strong>{number.format(data.total)}</strong>
            <span>{label}</span>
            <time dateTime={data.asOf}>{t.date} {snapshotDate(data.asOf, lang)}</time>
          </a>
        ))}
      </div>}
    </header>

    <nav className={styles.navigation} aria-label={labels.sections}>
      <div>
        {students && <a href="#students"><GraduationCap size={18} aria-hidden />{labels.students}</a>}
        {staff && <a href="#staff"><Presentation size={18} aria-hidden />{labels.staff}</a>}
      </div>
      <div>
        <Link href="/monitoring">{t.monitoring}<ArrowUpRight size={16} aria-hidden /></Link>
        <Link href="/documents"><BookOpen size={17} aria-hidden />{t.docs}</Link>
      </div>
    </nav>

    <AnalyticsComparison rows={history} lang={lang} />
    {error && <p className={styles.notice} role="status">{t.unavailable}</p>}
    {students ? <StudentCharts data={students} previous={previousStudents} lang={lang} /> :
      !error && <p className={styles.notice}>{t.students}. {t.empty}</p>}
    {staff ? <StaffCharts data={staff} previous={previousStaff} lang={lang} /> :
      !error && <p className={styles.notice}>{t.staff}. {t.empty}</p>}
  </main>;
}
