import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import i18n from "../i18n";

export type Theme = "dark" | "light";
export type Detail = "simple" | "scientific";
export type Lang = "de" | "en";

interface Settings {
  theme: Theme;
  setTheme: (t: Theme) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  detail: Detail;
  setDetail: (d: Detail) => void;
  presenting: boolean;
  setPresenting: (p: boolean) => void;
  tourOpen: boolean;
  setTourOpen: (o: boolean) => void;
}

const Ctx = createContext<Settings | null>(null);

function read<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable (private mode) – settings stay in memory */
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(
    () => (document.documentElement.dataset.theme as Theme) || "dark",
  );
  const [lang, setLangState] = useState<Lang>(() => (i18n.language?.startsWith("en") ? "en" : "de"));
  const [detail, setDetailState] = useState<Detail>(() => read("wff.detail", ["simple", "scientific"], "simple"));
  const [presenting, setPresentingState] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    write("wff.theme", t);
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    write("wff.lang", l);
    void i18n.changeLanguage(l);
  }, []);
  const setDetail = useCallback((d: Detail) => {
    setDetailState(d);
    write("wff.detail", d);
  }, []);

  const setPresenting = useCallback((p: boolean) => {
    setPresentingState(p);
    const el = document.documentElement;
    if (p && !document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => undefined);
    } else if (!p && document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#06070a" : "#f6f5f1");
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang === "de" ? "de-CH" : "en";
  }, [lang]);
  useEffect(() => {
    document.documentElement.classList.toggle("presenting", presenting);
  }, [presenting]);
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setPresentingState(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, lang, setLang, detail, setDetail, presenting, setPresenting, tourOpen, setTourOpen }),
    [theme, setTheme, lang, setLang, detail, setDetail, presenting, setPresenting, tourOpen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSettings outside provider");
  return v;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}
