import { ClipboardCheck, GraduationCap, Presentation, ShieldCheck, Trophy, type LucideIcon } from "lucide-react";
import { portalRoles, portalUI, type portalLocale } from "@/data/portal";
import { portalText } from "@/lib/supplements/copy";
import { rankingCopy } from "@/lib/faculty-ranking/copy";

type Destination = { id: string; href: string; label: string; description: string; icon: LucideIcon; public?: boolean };
const icons = { student: GraduationCap, teacher: Presentation, accreditation: ClipboardCheck, admin: ShieldCheck };

export function accountDestinations(locale: ReturnType<typeof portalLocale>, supplementHref: string): Destination[] {
  return [
    ...portalRoles.map(({ id, href }) => {
      const [label, description] = portalUI[locale][id];
      return { id, href, label, description, icon: icons[id] };
    }),
    { id: "evaluation", href: supplementHref, label: portalText[locale].portal,
      description: portalText[locale].teacherHelp, icon: GraduationCap },
    { id: "ranking", href: "/faculty-ranking", label: rankingCopy[locale].title,
      description: rankingCopy[locale].resultsIntro, icon: Trophy, public: true },
  ];
}
