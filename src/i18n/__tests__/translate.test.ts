import { en } from "../locales/en";
import { fr } from "../locales/fr";
import {
  joinList,
  localeFromLanguageCode,
  shortList,
  translate,
} from "../translate";

describe("locales", () => {
  it("have exactly the same keys in French and English", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
  });

  it("never contain an em dash in a displayed text", () => {
    const withDash = [...Object.values(fr), ...Object.values(en)].filter(
      (text) => text.includes("—"),
    );
    expect(withDash).toEqual([]);
  });

  it("use the same placeholders in both languages", () => {
    const placeholders = (text: string) =>
      (text.match(/\{\w+\}/g) ?? []).sort();
    const mismatched = (Object.keys(fr) as (keyof typeof fr)[]).filter(
      (key) => placeholders(fr[key]).join() !== placeholders(en[key]).join(),
    );
    expect(mismatched).toEqual([]);
  });
});

describe("translate", () => {
  it("fills the placeholders", () => {
    expect(translate("fr", "say.taken", { short: "Crème" })).toBe(
      "Crème : dans le panier.",
    );
  });
});

describe("localeFromLanguageCode", () => {
  it("picks French only for a French phone", () => {
    expect([
      localeFromLanguageCode("fr"),
      localeFromLanguageCode("de"),
      localeFromLanguageCode(null),
    ]).toEqual(["fr", "en", "en"]);
  });
});

describe("joinList", () => {
  it("joins the last item with the locale conjunction", () => {
    expect(joinList("fr", ["poulet demain", "crème vendredi", "soja"])).toBe(
      "poulet demain, crème vendredi et soja",
    );
  });
});

describe("shortList", () => {
  it("names one extra item instead of counting it", () => {
    expect(shortList("fr", ["poulet", "jambon", "steak", "crème"])).toBe(
      "poulet, jambon, steak et crème",
    );
  });

  it("counts the rest past one extra item", () => {
    expect(shortList("en", ["a", "b", "c", "d", "e"])).toBe(
      "a, b, c and 2 more",
    );
  });
});
