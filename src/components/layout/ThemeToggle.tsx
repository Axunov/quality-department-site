"use client";

import { Moon, Sun } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect, useSyncExternalStore } from "react";

const labels = {
  ru: { dark: "Включить тёмную тему", light: "Включить светлую тему" },
  uz: { dark: "Tungi mavzuni yoqiş", light: "Yoruğ mavzuni yoqiş" },
  en: { dark: "Enable dark theme", light: "Enable light theme" },
};

const mediaQuery = "(prefers-color-scheme: dark)";
const themeChanged = "okko-theme-change";
let transientPreference: boolean | undefined;

function readTheme() {
  if (transientPreference !== undefined) return transientPreference;
  try {
    const preference = window.localStorage.getItem("theme");
    if (preference === "light" || preference === "dark") return preference === "dark";
  } catch {
    // A browser blocking storage can still use its page theme and system preference.
    return document.documentElement.classList.contains("dark") || window.matchMedia(mediaQuery).matches;
  }
  return window.matchMedia(mediaQuery).matches;
}

function applyTheme() {
  document.documentElement.classList.toggle("dark", readTheme());
}

function subscribe(listener: () => void) {
  const system = window.matchMedia(mediaQuery);
  window.addEventListener(themeChanged, listener);
  window.addEventListener("storage", listener);
  system.addEventListener("change", listener);
  return () => {
    window.removeEventListener(themeChanged, listener);
    window.removeEventListener("storage", listener);
    system.removeEventListener("change", listener);
  };
}

const serverTheme = () => false;

export default function ThemeToggle() {
  const locale = useLocale();
  const current = locale === "uz" || locale === "en" ? locale : "ru";
  const dark = useSyncExternalStore(subscribe, readTheme, serverTheme);

  useEffect(() => {
    applyTheme();
    return subscribe(applyTheme);
  }, [locale]);

  function toggleTheme() {
    try {
      window.localStorage.setItem("theme", dark ? "light" : "dark");
    } catch {
      transientPreference = !dark;
    }
    window.dispatchEvent(new Event(themeChanged));
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="theme-toggle"
      aria-label={dark ? labels[current].light : labels[current].dark}
      title={dark ? labels[current].light : labels[current].dark}
    >
      {dark ? <Sun aria-hidden="true" size={18} /> : <Moon aria-hidden="true" size={18} />}
    </button>
  );
}
