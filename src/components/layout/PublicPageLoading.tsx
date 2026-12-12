"use client";

import { useLocale } from "next-intl";

const label = { ru: "Загрузка страницы…", uz: "Sahifa yuklanmoqda…", en: "Loading page…" };

export default function PublicPageLoading() {
  const locale = useLocale();
  return <div className="container-main py-9 sm:py-14">
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-9" role="status">
      <p className="text-sm font-semibold">{label[locale === "uz" || locale === "en" ? locale : "ru"]}</p>
      <div aria-hidden className="mt-4 grid gap-3 motion-safe:animate-pulse">
        <span className="h-4 w-2/3 rounded bg-[var(--surface-soft)]" />
        <span className="h-4 w-1/2 rounded bg-[var(--surface-soft)]" />
      </div>
    </div>
  </div>;
}
