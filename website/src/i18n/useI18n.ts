import { useTranslation } from "react-i18next";
import de, { type Dict } from "./locales/de";
import en from "./locales/en";

const dicts: Record<"de" | "en", Dict> = { de, en };

/** Replace {{name}} placeholders. */
export function interpolate(s: string, vars?: Record<string, string | number>) {
  if (!vars) return s;
  return s.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? String(vars[k]) : `{{${k}}}`));
}

/**
 * Typed access to the central translation dictionaries.
 * Re-renders on language change via react-i18next.
 */
export function useI18n() {
  const { i18n } = useTranslation();
  const lang: "de" | "en" = i18n.language?.startsWith("en") ? "en" : "de";
  return { d: dicts[lang], lang, f: interpolate };
}
