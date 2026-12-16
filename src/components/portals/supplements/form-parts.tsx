import { Button as UiButton } from "@/components/ui/button";
import type { FormEvent, ReactNode } from "react";
import type { SupplementLocale } from "@/lib/supplements/copy";

type Submit = (data: FormData) => void | Promise<unknown>;
const dateLocale = { ru:"ru-RU", uz:"uz-Latn-UZ", en:"en-GB" };
export const formatDate = (value: string, locale: SupplementLocale) =>
  new Intl.DateTimeFormat(dateLocale[locale], {dateStyle:"medium", timeZone:"Asia/Tashkent"}).format(new Date(value));
export const formString = (data: FormData, key: string) => String(data.get(key) ?? "");
export const handleForm = (submit: Submit) => (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  void submit(new FormData(event.currentTarget, event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : undefined));
};

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="portal-field">{label}{children}</label>;
}
export function Button({ children, primary, disabled, value, name, onClick, pressed }: {
  children: ReactNode; primary?: boolean; disabled?: boolean; value?: string; name?: string; onClick?: () => void; pressed?: boolean;
}) {
  return <UiButton variant={primary ? "default" : "outline"} type={onClick ? "button" : "submit"} name={name} value={value} aria-pressed={pressed}
    className={primary ? "evaluation-primary" : "evaluation-button"} disabled={disabled} onClick={onClick}>{children}</UiButton>;
}
