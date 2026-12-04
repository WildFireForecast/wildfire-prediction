import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import de from "./locales/de";
import en from "./locales/en";

function initialLanguage(): "de" | "en" {
  try {
    const stored = localStorage.getItem("wff.lang");
    if (stored === "de" || stored === "en") return stored;
  } catch {
    /* ignore */
  }
  const nav = typeof navigator !== "undefined" ? navigator.language : "de";
  return nav.toLowerCase().startsWith("de") ? "de" : "en";
}

void i18n.use(initReactI18next).init({
  resources: { de: { translation: de }, en: { translation: en } },
  lng: initialLanguage(),
  fallbackLng: "de",
  interpolation: { escapeValue: false },
  returnObjects: true,
  returnNull: false,
});

export default i18n;
