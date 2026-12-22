"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Bell, ChevronRight, PanelLeft, Search, X, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/routing";
import { normalizeUzbekSearch } from "@/lib/uzbekAlphabet";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import ThemeToggle from "@/components/layout/ThemeToggle";
import AccountGateway from "@/components/layout/AccountGateway";

export type ShellItem = { href: string; label: string; icon: LucideIcon; badge?: number; exact?: boolean };
export type ShellGroup = { label?: string; items: readonly ShellItem[] };
type Notifications = { href: string; label: string; unread?: number };

export function PortalAppShell({ title, locale, groups, supplementHref, children, footer, notifications, initiallyCollapsed = false }: {
  title: string; locale: string; groups: readonly ShellGroup[]; supplementHref?: string;
  children: ReactNode; footer?: ReactNode; notifications?: Notifications; initiallyCollapsed?: boolean;
}) {
  const t = useTranslations("PortalShell");
  const path = usePathname();
  const sidebarId = useId();
  const dialogTitle = useId();
  const [desktopCollapsed, setDesktopCollapsed] = useState(initiallyCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const notificationToggle = useRef<HTMLDetailsElement>(null);
  const items = groups.flatMap(group => group.items);
  const current = items.filter(item => item.href === path || (!item.exact && path.startsWith(item.href + "/")))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const commands = [...items, { href: "/portal", label: t("accounts") }, { href: "/", label: t("site") }];
  const term = normalizeUzbekSearch(query.trim());
  const results = commands.filter(item => normalizeUzbekSearch(item.label).includes(term));

  function openSearch() {
    if (!dialog.current?.open) dialog.current?.showModal();
    input.current?.focus();
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k" && !event.isComposing) {
        event.preventDefault();
        openSearch();
      }
      if (event.key === "Escape" && !dialog.current?.open) {
        if (notificationToggle.current?.open) {
          notificationToggle.current.open = false;
          notificationToggle.current.querySelector("summary")?.focus();
        } else if (mobileOpen) {
          setMobileOpen(false);
          mobileTrigger.current?.focus();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return <div className="min-h-dvh bg-background text-foreground">
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border bg-card px-3 py-2 md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Button ref={mobileTrigger} type="button" variant="secondary" size="icon-lg" className="size-11 lg:hidden"
          aria-label={t(mobileOpen ? "closeMenu" : "openMenu")} aria-expanded={mobileOpen} aria-controls={sidebarId}
          onClick={() => setMobileOpen(value => !value)}>{mobileOpen ? <X aria-hidden /> : <PanelLeft aria-hidden />}</Button>
        <Button type="button" variant="secondary" size="icon-lg" className="hidden size-11 lg:inline-flex"
          aria-label={t(desktopCollapsed ? "openMenu" : "closeMenu")} aria-expanded={!desktopCollapsed} aria-controls={sidebarId}
          onClick={() => setDesktopCollapsed(value => !value)}><PanelLeft aria-hidden /></Button>
        <nav aria-label={t("breadcrumbs")} className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm">
          <Link href="/portal" className="hidden font-semibold text-brand hover:underline sm:inline">{t("accounts")}</Link>
          <ChevronRight aria-hidden className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
          <span className="font-bold">{title}</span>
          {current && current.label !== title && <>
            <ChevronRight aria-hidden className="hidden size-4 shrink-0 text-muted-foreground md:block" />
            <span aria-current="page" className="hidden text-muted-foreground md:inline">{current.label}</span>
          </>}
        </nav>
      </div>
      <div className="flex flex-wrap items-center gap-2" aria-label={t("toolbar")}>
        <Button ref={searchTrigger} type="button" variant="secondary" size="icon-lg" className="size-11"
          aria-label={t("search")} aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k" onClick={openSearch}>
          <Search aria-hidden />
        </Button>
        <details ref={notificationToggle} className="relative">
          <summary aria-label={t("notifications")} className="relative grid size-11 cursor-pointer list-none place-items-center rounded-lg border border-border hover:bg-secondary [&::-webkit-details-marker]:hidden">
            <Bell aria-hidden className="size-4" />
            {!!notifications?.unread && <span className="absolute -end-1 -top-1 min-w-5 rounded-full bg-destructive px-1 text-center text-xs font-bold text-white">{notifications.unread}</span>}
          </summary>
          <div className="absolute end-0 z-40 mt-2 w-[min(16rem,calc(100vw-2rem))] rounded-xl border border-border bg-card p-3 shadow-panel">
            <p className="text-sm font-bold">{t("notifications")}</p>
            {notifications ? <Link href={notifications.href} className="mt-2 block rounded-md p-2 text-sm text-brand hover:bg-secondary"
              onClick={() => notificationToggle.current?.removeAttribute("open")}>{notifications.label}</Link>
              : <p className="mt-2 text-sm text-muted-foreground">{t("noNotificationFeed")}</p>}
          </div>
        </details>
        <ThemeToggle />
        <LanguageSwitcher />
      </div>
    </header>

    <div className={desktopCollapsed ? "grid min-w-0" : "grid min-w-0 lg:grid-cols-[16rem_minmax(0,1fr)]"}>
      <aside id={sidebarId} className={`min-w-0 self-start border-b border-border bg-card p-3 lg:sticky lg:top-16 lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:border-e lg:border-b-0 ${mobileOpen ? "block" : "hidden"} ${desktopCollapsed ? "lg:hidden" : "lg:block"}`}>
        <nav aria-label={t("navigation")} className="grid gap-3">
          {groups.map(group => <div key={group.label ?? title} className="grid gap-1">
            {group.label && <p className="px-3 text-xs font-semibold text-muted-foreground">{group.label}</p>}
            {group.items.map(({ href, label, icon: Icon, badge }) => <Link key={href} href={href} prefetch={false}
              aria-current={current?.href === href ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
              className="flex min-h-11 items-center gap-2.5 rounded-lg border-s-2 border-transparent px-3 py-2 text-sm hover:bg-secondary aria-[current=page]:border-brand aria-[current=page]:bg-secondary aria-[current=page]:font-bold aria-[current=page]:text-brand">
              <Icon aria-hidden className="size-4 shrink-0" /><span>{label}</span>
              {!!badge && <span className="ms-auto rounded-full bg-destructive px-2 text-xs font-bold text-white">{badge}</span>}
            </Link>)}
          </div>)}
        </nav>
        <div className="mt-4 grid gap-2 border-t border-border pt-4">
          <AccountGateway locale={locale} supplementHref={supplementHref} layout="inline" onNavigate={() => setMobileOpen(false)} />
          <Link href="/" className="rounded-lg px-3 py-2 text-sm font-semibold text-brand hover:bg-secondary">{t("site")}</Link>
          {footer}
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>

    <dialog ref={dialog} className="quick-search border-border bg-card text-foreground" aria-labelledby={dialogTitle}
      onClose={() => { setQuery(""); searchTrigger.current?.focus(); }}
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.close();
        }
        if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !event.altKey) {
          const links = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-command]"));
          const active = links.indexOf(document.activeElement as HTMLElement);
          if (links.length === 0 || (active < 0 && event.target !== input.current)) return;
          event.preventDefault();
          if (event.key === "ArrowDown") links[Math.min(links.length - 1, active + 1)].focus();
          else if (active > 0) links[active - 1].focus();
          else input.current?.focus();
        }
      }}>
      <div className="flex items-center justify-between gap-2 border-b border-border p-4">
        <h2 id={dialogTitle} className="font-bold">{t("search")}</h2>
        <kbd className="ms-auto hidden rounded border border-border px-2 text-xs text-muted-foreground sm:inline">Ctrl / ⌘ + K</kbd>
        <Button type="button" variant="ghost" size="icon" aria-label={t("closeSearch")} onClick={() => dialog.current?.close()}><X aria-hidden /></Button>
      </div>
      <div className="grid gap-3 p-4">
        <input ref={input} type="search" aria-label={t("searchHint")} placeholder={t("searchHint")} value={query} maxLength={100}
          onChange={event => setQuery(event.target.value)}
          className="w-full rounded-lg border border-border bg-background px-3 py-2.5" />
        {results.length ? <ul className="grid max-h-[46dvh] gap-1 overflow-y-auto">
          {results.map(item => <li key={item.href}>
            <Link href={item.href} prefetch={false} data-command className="block rounded-lg px-3 py-2 text-sm hover:bg-secondary focus-visible:bg-secondary"
              onClick={() => { dialog.current?.close(); setMobileOpen(false); }}>{item.label}</Link>
          </li>)}
        </ul> : <p role="status" className="text-sm text-muted-foreground">{t("noResults")}</p>}
      </div>
    </dialog>
  </div>;
}
