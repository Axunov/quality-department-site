"use client";

import { SkeletonGrid } from "@/components/motion/UnifiedMotion";
import { useEffect, useState } from "react";
import { Bell, ClipboardList, MailPlus } from "lucide-react";
import { Link, useRouter } from "@/i18n/routing";

type Profile = {
  resolved_group_name: string;
  teacher_survey_title: string;
  teacher_survey_available: boolean;
  teacher_survey_completed: boolean;
};
type GenericSurvey = { id:string; title_ru:string; title_uz:string; title_en:string; description_ru:string|null; description_uz:string|null; description_en:string|null; ends_at:string|null; status:"assigned"|"in_progress"|"completed" };

const content = {
  ru: {
    eyebrow: "Личный кабинет",
    title: "Здравствуйте",
    group: "Учебная группа",
    surveys: "Доступные опросы",
    survey: "Преподаватель глазами студента",
    surveyDescription:
      "Анонимная оценка качества преподавания в текущем семестре.",
    available: "Доступен для прохождения",
    completed: "Опрос завершён",
    unavailable: "Сейчас недоступен",
    start: "Пройти опрос",
    logout: "Выйти",
    loading: "Загрузка кабинета…",
    privacy:
      "Личный кабинет подтверждает только факт участия. Ответы анкеты не связываются с вашим Ф.И.О. или Student ID.",
    continue: "Продолжить", deadline: "Срок", anonymousDone: "Пройден анонимно",
    writeAppeal: "Написать обращение", myAppeals: "Мои обращения", notifications: "Уведомления",
  },
  uz: {
    eyebrow: "Şaxsiy kabinet",
    title: "Assalomu alaykum",
    group: "Öquv guruhi",
    surveys: "Mavjud sörovlar",
    survey: "Öqituvçi talaba nigohida",
    surveyDescription: "Joriy semestrdagi öqitiş sifatini anonim baholaş.",
    available: "Iştirok etiş mumkin",
    completed: "Sörov yakunlangan",
    unavailable: "Hozir mavjud emas",
    start: "Sörovni boşlaş",
    logout: "Çiqiş",
    loading: "Kabinet yuklanmoqda…",
    privacy:
      "Şaxsiy kabinet faqat iştirok etganlik holatini qayd etadi. Javoblar F.I.Ş. yoki Student ID bilan boğlanmaydi.",
    continue: "Davom ettiriş", deadline: "Muddat", anonymousDone: "Anonim yakunlangan",
    writeAppeal: "Murojaat yoziş", myAppeals: "Mening murojaatlarim", notifications: "Bildirişnomalar",
  },
  en: {
    eyebrow: "Student account",
    title: "Welcome",
    group: "Study group",
    surveys: "Available surveys",
    survey: "Teacher Through the Eyes of a Student",
    surveyDescription: "Anonymous assessment of teaching quality this semester.",
    available: "Available",
    completed: "Survey completed",
    unavailable: "Currently unavailable",
    start: "Take survey",
    logout: "Sign out",
    loading: "Loading account…",
    privacy:
      "Your account records participation only. Survey answers are not linked to your name or Student ID.",
    continue: "Continue", deadline: "Deadline", anonymousDone: "Completed anonymously",
    writeAppeal: "Write an appeal", myAppeals: "My appeals", notifications: "Notifications",
  },
} as const;

export default function StudentDashboard({ locale }: { locale: string }) {
  const lang = locale === "uz" || locale === "en" ? locale : "ru";
  const t = content[lang];
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [genericSurveys, setGenericSurveys] = useState<GenericSurvey[]>([]);
  const [unread, setUnread] = useState(0);
  const [clock, setClock] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    void fetch("/api/student/profile", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          router.replace("/student/login");
          return;
        }
        const result = (await response.json()) as {
          profile?: Profile;
        };
        if (!result.profile) {
          router.replace("/student/login");
          return;
        }
        setProfile(result.profile);
        const surveysResponse = await fetch("/api/student/surveys", { cache: "no-store" });
        if (surveysResponse.ok) setGenericSurveys(((await surveysResponse.json()) as {surveys?:GenericSurvey[]}).surveys || []);
        const notificationResponse = await fetch("/api/student/notifications", { cache: "no-store" });
        if (notificationResponse.ok) setUnread((((await notificationResponse.json()) as {notifications?:{read_at:string|null}[]}).notifications || []).filter(x=>!x.read_at).length);
      });
  }, [router]);

  async function logout() {
    await fetch("/api/student/logout", { method: "POST" });
    router.replace("/student/login");
  }

  if (!profile) {
    return (
      <main className="container-main py-16">
        <SkeletonGrid label={t.loading}/>
      </main>
    );
  }

  const actionable = genericSurveys.filter(survey => survey.status !== "completed" && (!survey.ends_at || Date.parse(survey.ends_at) >= clock)).length;
  const stats = {
    ru: ["Доступные назначенные опросы", "Непрочитанные уведомления"],
    uz: ["Mavjud tayinlangan sörovlar", "Öqilmagan bildirişnomalar"],
    en: ["Available assigned surveys", "Unread notifications"],
  }[lang];
  const status = profile.teacher_survey_completed
    ? t.completed
    : profile.teacher_survey_available
      ? t.available
      : t.unavailable;

  return (
    <main className="container-main py-8 sm:py-12">
      <div className="flex flex-col justify-between gap-5 rounded-[30px] bg-gradient-to-br from-[#083b73] to-[#087d83] p-7 text-white shadow-xl sm:flex-row sm:items-end sm:p-10">
        <div>
          <p className="text-sm font-black uppercase tracking-[.2em] text-cyan-100">
            {t.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-black sm:text-5xl">
            {t.title}!
          </h1>
          <p className="mt-4 text-blue-50">
            {t.group}: <strong>{profile.resolved_group_name}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="self-start rounded-xl border border-white/40 px-5 py-3 font-bold text-white transition hover:bg-white/10 sm:self-auto"
        >
          {t.logout}
        </button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <a href="#student-surveys" className="campus-card"><strong className="text-3xl font-black">{actionable}</strong><span className="mt-2 text-sm">{stats[0]}</span></a>
        <button type="button" className="campus-card items-start text-left" onClick={() => router.push("/student/notifications")}><strong className="text-3xl font-black">{unread}</strong><span className="mt-2 text-sm">{stats[1]}</span></button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link href="/student/appeals" className="flex items-center gap-3 rounded-xl bg-primary p-5 font-bold !text-white hover:bg-[var(--primary-light)]">
          <MailPlus aria-hidden className="size-5 shrink-0" />{t.writeAppeal}
        </Link>
        <Link href="/student/appeals" className="flex items-center gap-3 rounded-xl border border-border bg-card p-5 font-bold text-foreground hover:border-brand">
          <ClipboardList aria-hidden className="size-5 shrink-0 text-brand" />{t.myAppeals}
        </Link>
        <Link href="/student/notifications" className="flex items-center gap-3 rounded-xl border border-border bg-card p-5 font-bold text-foreground hover:border-brand">
          <Bell aria-hidden className="size-5 shrink-0 text-brand" />{t.notifications}
          {unread > 0 && <span className="ms-auto rounded-full bg-destructive px-2 py-0.5 text-xs font-bold text-white">{unread}</span>}
        </Link>
      </div>

      <p className="mt-7 rounded-xl border border-border bg-secondary p-5 text-sm leading-6 text-foreground">
        {t.privacy}
      </p>

      <section id="student-surveys" className="mt-9 scroll-mt-32">
        <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">{t.surveys}</h2>
        <article className="mt-5 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <p className="text-xs font-black uppercase tracking-[.18em] text-brand">
                {profile.teacher_survey_title || t.survey}
              </p>
              <h3 className="mt-2 text-2xl font-black text-slate-900">{t.survey}</h3>
              <p className="mt-3 leading-7 text-slate-600">{t.surveyDescription}</p>
              <span
                className={`mt-5 inline-flex rounded-full px-4 py-2 text-sm font-black ${
                  profile.teacher_survey_completed
                    ? "bg-emerald-100 text-emerald-800"
                    : profile.teacher_survey_available
                      ? "bg-blue-100 text-blue-800"
                      : "bg-slate-100 text-slate-600"
                }`}
              >
                {status}
              </span>
            </div>
            {profile.teacher_survey_available && !profile.teacher_survey_completed && (
              <button
                type="button"
                onClick={() => router.push("/surveys/teacher")}
                className="rounded-2xl bg-blue-700 px-7 py-4 text-lg font-black text-white transition hover:bg-blue-800"
              >
                {t.start}
              </button>
            )}
          </div>
        </article>
        {genericSurveys.map((survey) => {
          const title = survey[`title_${lang}`];
          const description = survey[`description_${lang}`];
          const complete = survey.status === "completed";
          return <article key={survey.id} className="mt-5 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm"><div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center"><div><h3 className="text-2xl font-black text-slate-900">{title}</h3>{description&&<p className="mt-3 leading-7 text-slate-600">{description}</p>}{survey.ends_at&&<p className="mt-3 text-sm font-semibold text-slate-500">{t.deadline}: {new Date(survey.ends_at).toLocaleDateString(lang==="ru"?"ru-RU":lang==="uz"?"uz-UZ":"en-GB")}</p>}<span className={`mt-5 inline-flex rounded-full px-4 py-2 text-sm font-black ${complete?"bg-emerald-100 text-emerald-800":"bg-blue-100 text-blue-800"}`}>{complete?t.anonymousDone:t.available}</span></div>{!complete&&<button type="button" onClick={()=>router.push(`/surveys/student/${survey.id}`)} className="rounded-2xl bg-blue-700 px-7 py-4 text-lg font-black text-white transition hover:bg-blue-800">{survey.status==="in_progress"?t.continue:t.start}</button>}</div></article>;
        })}
      </section>
    </main>
  );
}
