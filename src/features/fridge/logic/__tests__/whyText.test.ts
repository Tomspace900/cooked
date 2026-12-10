import { openedText, shortDate, whyText } from "../whyText";

// Mercredi 4 novembre 2026, midi.
const NOW = new Date(2026, 10, 4, 12).getTime();
const title = (key: string) =>
  key === "quiche" ? "quiche lorraine" : undefined;

describe("whyText (D-167)", () => {
  it("makes the phrase of every source, in the phone's language and at its hour", () => {
    const sources = [
      "shopping",
      "told",
      "added",
      "rebuy",
      "cooked",
      "finished",
    ] as const;
    expect(
      sources.map((source) => whyText({ source, at: NOW }, "fr", title)),
    ).toEqual([
      "Coché au magasin le 04/11",
      "Tu me l’as dit le 04/11",
      "Ajouté à la main le 04/11",
      "Tu as voulu le racheter",
      "Cuisiné le 04/11",
      "Fini le 04/11",
    ]);
    expect(whyText({ source: "added", at: NOW }, "en", title)).toBe(
      "Added by hand on 04/11",
    );
  });

  it("names the dish of a recipe, or says a recipe when it is gone (D-136)", () => {
    expect([
      whyText({ source: "recipe", at: NOW, recipe: "quiche" }, "fr", title),
      whyText({ source: "recipe", at: NOW, recipe: "gone" }, "fr", title),
      whyText({ source: "recipe", at: NOW }, "en", title),
    ]).toEqual(["Pour quiche lorraine", "Pour une recette", "For a recipe"]);
  });

  it("says when an opened product was opened (D-182)", () => {
    expect([
      openedText(NOW, "fr"),
      openedText(NOW, "en"),
      shortDate(NOW),
    ]).toEqual(["Ouvert le 04/11", "Opened on 04/11", "04/11"]);
  });
});
