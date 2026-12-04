import { useTranslation } from "react-i18next";
import { useMemo } from "react";

export function localeFor(lang: string) {
  return lang.startsWith("en") ? "en-GB" : "de-CH";
}

export function makeFormat(lang: string) {
  const loc = localeFor(lang);
  const nf = (o: Intl.NumberFormatOptions) => new Intl.NumberFormat(loc, o);
  const pct2 = nf({ style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct1 = nf({ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pct0 = nf({ style: "percent", maximumFractionDigits: 0 });
  const int = nf({ maximumFractionDigits: 0 });
  const dateLong = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const dateShort = new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const monthYear = new Intl.DateTimeFormat(loc, { month: "short", year: "numeric", timeZone: "UTC" });
  const dayMonth = new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", timeZone: "UTC" });
  const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
  return {
    locale: loc,
    pct: (v: number, digits: 0 | 1 | 2 = 2) => (digits === 2 ? pct2 : digits === 1 ? pct1 : pct0).format(v),
    int: (v: number) => int.format(v),
    num: (v: number, digits = 2) => nf({ minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v),
    signed: (v: number, digits = 2) =>
      nf({ minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: "exceptZero" }).format(v),
    score: (v: number) => nf({ minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(v),
    date: (iso: string) => dateLong.format(toDate(iso)),
    dateShort: (iso: string) => dateShort.format(toDate(iso)),
    monthYear: (iso: string) => monthYear.format(toDate(iso)),
    dayMonth: (iso: string) => dayMonth.format(toDate(iso)),
    coord: (lat: number, lon: number) =>
      `${nf({ minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(Math.abs(lat))}° ${lat >= 0 ? "N" : "S"}, ${nf({
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      }).format(Math.abs(lon))}° ${lon >= 0 ? "E" : "W"}`,
  };
}

export type Fmt = ReturnType<typeof makeFormat>;

export function useFormat(): Fmt {
  const { i18n } = useTranslation();
  return useMemo(() => makeFormat(i18n.language), [i18n.language]);
}

/** Days between two ISO dates (UTC). */
export function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}
export function addDays(iso: string, n: number) {
  const d = new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000);
  return d.toISOString().slice(0, 10);
}
