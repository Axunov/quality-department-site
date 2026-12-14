import { ClipboardList, FileSearch, LogIn, MessageSquare } from "lucide-react";
import { Link } from "@/i18n/routing";
import type { portalLocale } from "@/data/portal";

const labels = {
  ru: ["Пройти опрос", "Подать обращение", "Найти документ", "Войти в кабинет"],
  uz: ["Sörovda qatnaşiş", "Murojaat yuboriş", "Hujjat topiş", "Kabinetga kiriş"],
  en: ["Take a survey", "Submit an appeal", "Find a document", "Sign in to an account"],
};
const tasks = [
  { href: "/surveys", icon: ClipboardList, tone: "text-sky-700 [.dark_&]:text-sky-300" },
  { href: "/appeals", icon: MessageSquare, tone: "text-teal-700 [.dark_&]:text-teal-300" },
  { href: "/documents", icon: FileSearch, tone: "text-violet-700 [.dark_&]:text-violet-300" },
  { href: "/portal", icon: LogIn, tone: "text-amber-700 [.dark_&]:text-amber-300" },
] as const;

export function ServiceShortcuts({ locale }: { locale: ReturnType<typeof portalLocale> }) {
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
    {tasks.map(({ href, icon: Icon, tone }, index) => (
      <Link key={href} href={href} className="campus-filter flex min-h-14 items-center gap-2 px-3 py-2 text-sm font-bold">
        <Icon size={20} className={`shrink-0 ${tone}`} aria-hidden />{labels[locale][index]}
      </Link>
    ))}
  </div>;
}
