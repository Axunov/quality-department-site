"use client";

import { ArrowUpRight, ChevronDown, Ticket } from "lucide-react";
import { useContext } from "react";
import { PortalDestinationContext } from "./portal-destination-context";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { portalLocale } from "@/data/portal";
import { accountDestinations } from "./account-destinations";

export default function AccountGateway({ locale, supplementHref, onNavigate, layout = "popover" }: {
  locale: string; supplementHref?: string; onNavigate?: () => void; layout?: "popover" | "inline";
}) {
  const siteSupplementHref = useContext(PortalDestinationContext);
  const t = useTranslations("PortalShell");
  function dismiss(target: HTMLElement) {
    target.closest("details")?.removeAttribute("open");
    onNavigate?.();
  }
  return <details className="account-gateway relative" name={layout === "inline" ? undefined : "masthead"} onKeyDown={event => {
    if (event.key === "Escape" && event.currentTarget.open) {
      event.stopPropagation();
      event.currentTarget.open = false;
      event.currentTarget.querySelector("summary")?.focus();
    }
  }}>
    <summary className="account-trigger justify-between">{t("accounts")} <ChevronDown aria-hidden className="size-4 shrink-0" /></summary>
    <div className={layout === "inline" ? "mt-2 rounded-lg border border-border bg-card p-1" : "account-panel editorial-glass"}>
      {accountDestinations(portalLocale(locale), supplementHref ?? siteSupplementHref).map(({ id, href, label, description, icon: Icon }) =>
        <Link key={id} href={href} prefetch={false} className="account-option min-w-0 wrap-anywhere" onClick={event => dismiss(event.currentTarget)}>
          <span className="account-icon" data-account={id}><Icon size={18} aria-hidden /></span>
          <span><strong className="text-sm">{label}</strong>{layout === "popover" && <small>{description}</small>}</span>
        </Link>
      )}
      <Link href="/appeals#track" className="account-shortcut" onClick={event => dismiss(event.currentTarget)}>
        <Ticket size={17} aria-hidden />{t("trackAppeal")}
      </Link>
      <Link href="/portal" className="account-shortcut" onClick={event => dismiss(event.currentTarget)}>
        {t("allAccounts")}<ArrowUpRight size={16} aria-hidden />
      </Link>
    </div>
  </details>;
}
