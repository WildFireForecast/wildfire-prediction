import { describe, expect, it } from "vitest";
import de from "../../src/i18n/locales/de";
import en from "../../src/i18n/locales/en";

type Tree = Record<string, unknown>;

/** Flatten a dictionary into "a.b.c" → value pairs (arrays by index). */
function flatten(obj: unknown, prefix = "", out: Record<string, unknown> = {}) {
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj as Tree)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else {
    out[prefix] = obj;
  }
  return out;
}

const fde = flatten(de);
const fen = flatten(en);

describe("translations", () => {
  it("German and English have the same keys", () => {
    const a = Object.keys(fde).sort();
    const b = Object.keys(fen).sort();
    expect(a.filter((k) => !(k in fen))).toEqual([]);
    expect(b.filter((k) => !(k in fde))).toEqual([]);
  });

  it("no empty strings (except intentionally empty units)", () => {
    for (const [k, v] of [...Object.entries(fde), ...Object.entries(fen)]) {
      if (typeof v === "string" && !k.startsWith("explorer.unit.")) expect(v.trim(), k).not.toBe("");
    }
  });

  it("German texts use Swiss spelling (no ß)", () => {
    const bad = Object.entries(fde).filter(([, v]) => typeof v === "string" && v.includes("ß"));
    expect(bad).toEqual([]);
  });

  it("interpolation placeholders match between languages", () => {
    const ph = (s: unknown) => (typeof s === "string" ? (s.match(/{{\s*\w+\s*}}/g) ?? []).sort().join(",") : "");
    const diff = Object.keys(fde).filter((k) => ph(fde[k]) !== ph(fen[k]));
    expect(diff).toEqual([]);
  });

  it("required disclaimer is present verbatim in German", () => {
    const all = Object.values(fde).filter((v) => typeof v === "string").join("\n");
    expect(all).toContain(
      "Historische Modellvorhersagen auf verfügbaren Test-Samples aus den Jahren 2021–2022. Keine operative Echtzeit-Waldbrandwarnung.",
    );
  });
});

describe("feature descriptions", () => {
  it("every model feature has a description in both languages", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const models = JSON.parse(readFileSync(resolve(__dirname, "../../public/data/models.json"), "utf8")) as { features: string[] }[];
    const all = new Set(models.flatMap((m) => m.features));
    for (const f of all) {
      expect((de.method.featureDesc as Record<string, string>)[f], `de ${f}`).toBeTruthy();
      expect((en.method.featureDesc as Record<string, string>)[f], `en ${f}`).toBeTruthy();
    }
  });
});
