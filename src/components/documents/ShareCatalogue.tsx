"use client";

import { Link2 } from "lucide-react";
import { useState } from "react";

const copy = {
  ru: { button:"Скопировать ссылку", ok:"Ссылка скопирована", fallback:"Ссылка на подборку" },
  uz: { button:"Havolani nusxalash", ok:"Havola nusxalandi", fallback:"Tanlov havolasi" },
  en: { button:"Copy link", ok:"Link copied", fallback:"Link to this selection" },
};

export function ShareCatalogue({locale}: {locale:keyof typeof copy}) {
  const t = copy[locale];
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState("");
  async function share() {
    setCopied(false);
    setFallback("");
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch { setFallback(url); }
  }
  return <div className="flex flex-wrap items-center gap-2">
    <button type="button" className="campus-filter inline-flex items-center gap-2" onClick={share}>
      <Link2 size={16} aria-hidden />{t.button}
    </button>
    {copied && <span role="status" className="text-sm">{t.ok}</span>}
    {fallback && <input readOnly aria-label={t.fallback} value={fallback} onFocus={event=>event.currentTarget.select()} className="w-52 rounded border px-2 py-1 text-sm"/>}
  </div>;
}
