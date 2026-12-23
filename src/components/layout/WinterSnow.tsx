"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { isWinterSeason, nextWinterCheck } from "@/lib/winter-season.mjs";
import styles from "./WinterSnow.module.css";

const storageKey = "quality-winter-snow-disabled";
const preferenceEvent = "quality-winter-preference";
let fallbackDisabled = false;
const reducedMotion = "(prefers-reduced-motion: reduce)";
const serverSnapshot = () => false;

function activeSnapshot() {
  return isWinterSeason() && !document.hidden && !window.matchMedia(reducedMotion).matches;
}

function subscribeSeason(notify: () => void) {
  const media = window.matchMedia(reducedMotion);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const refresh = () => {
    clearTimeout(timer);
    notify();
    const next = nextWinterCheck(Date.now());
    if (next !== null && !document.hidden) timer = setTimeout(refresh, next);
  };
  refresh();
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("focus", refresh);
  media.addEventListener("change", refresh);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("focus", refresh);
    media.removeEventListener("change", refresh);
  };
}

function preferenceSnapshot() {
  try { return localStorage.getItem(storageKey) === "1"; }
  catch { return fallbackDisabled; }
}

function subscribePreference(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(preferenceEvent, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(preferenceEvent, notify);
  };
}

function togglePreference() {
  const next = !preferenceSnapshot();
  fallbackDisabled = next;
  try { localStorage.setItem(storageKey, next ? "1" : "0"); } catch { /* session fallback */ }
  window.dispatchEvent(new Event(preferenceEvent));
}

const copy = {
  ru: { label: "Зимняя анимация", pause: "Отключить снег", resume: "Включить снег" },
  uz: { label: "Qiş animatsiyasi", pause: "Qorni öçiriş", resume: "Qorni yoqiş" },
  en: { label: "Winter animation", pause: "Turn snow off", resume: "Turn snow on" },
};

const flakes = Array.from({ length: 28 }, (_, i) => {
  const crystal = i % 4 === 0;
  return {
    crystal,
    style: {
      "--snow-x": `${(i * 37.3 + 3) % 100}%`,
      "--snow-size": `${crystal ? 10 + (i % 3) * 2 : 3 + i % 4}px`,
      "--snow-duration": `${14 + (i * 7 % 13)}s`,
      "--snow-delay": `-${(i * 4.7 + 2) % 24}s`,
      "--snow-drift": `${(i % 2 ? 1 : -1) * (14 + (i * 13 % 44))}px`,
      "--snow-opacity": `${0.42 + (i % 4) * 0.10}`,
    } as CSSProperties,
  };
});

export default function WinterSnow({ locale }: { locale: string }) {
  const active = useSyncExternalStore(subscribeSeason, activeSnapshot, serverSnapshot);
  const disabled = useSyncExternalStore(subscribePreference, preferenceSnapshot, serverSnapshot);
  const t = copy[locale === "uz" || locale === "en" ? locale : "ru"];
  if (!active) return null;

  return (
    <>
      {!disabled && <div className={styles.layer} aria-hidden="true" data-winter-snow>
        {flakes.map(({ crystal, style }, i) => (
          <span key={i} className={crystal ? styles.crystal : styles.dot} style={style}>
            {crystal ? "❄" : ""}
          </span>
        ))}
      </div>}
      <button type="button" className={styles.toggle} aria-label={t.label} aria-pressed={!disabled}
        title={disabled ? t.resume : t.pause} onClick={togglePreference} data-winter-toggle>
        <span aria-hidden="true">❄</span>
      </button>
    </>
  );
}
