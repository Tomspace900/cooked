import type { Locale } from "@/i18n/translate";
import { ambientVoice, troubleMessage } from "../troubleMessages";

const LOCALES: Locale[] = ["fr", "en"];

describe("ambientVoice", () => {
  it("says, warmly, that the server got stuck, in both languages", () => {
    expect(
      LOCALES.map((locale) => ambientVoice(locale, "Rien ne presse.", true)),
    ).toEqual([
      "Quelque chose a coincé de mon côté. Je garde ce que je sais, rien n’est perdu.",
      "Something got stuck on my end. I’m keeping what I know, nothing is lost.",
    ]);
  });

  it("keeps the whisper while the server answers", () => {
    expect(ambientVoice("fr", "Rien ne presse.", false)).toBe(
      "Rien ne presse.",
    );
  });
});

describe("troubleMessage", () => {
  it("has a text for a stuck screen in both languages, without an em dash", () => {
    const texts = LOCALES.map((locale) => troubleMessage(locale, "screen"));
    expect(texts).toEqual([
      "Oups, quelque chose a coincé. Rien n’est perdu.",
      "Oops, something got stuck. Nothing is lost.",
    ]);
    expect(texts.filter((text) => text.includes("—"))).toEqual([]);
  });
});
