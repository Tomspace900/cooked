import { dishScene } from "../dishScene";
import type { HangingDrop } from "../logic/deck";
import { CATALOG, item, NOW, TODAY } from "./fixtures";

function glassOf(drop: HangingDrop) {
  const scene = dishScene({
    locale: "fr",
    theme: "night",
    deck: [],
    drops: [drop],
    moods: [],
    now: NOW,
    today: TODAY,
    frameHeight: 844,
    catalog: CATALOG,
  });
  return scene.blobs.find((b) => b.role === "drop")?.glass;
}

const productColor = (key: string) => CATALOG.find((p) => p.key === key)!.color;

describe("dishScene : gouttes d'ingrédients en verre, comme chez toi", () => {
  test("un produit là est plein, de sa couleur ; orange s'il est à finir vite", () => {
    const chicken = item("chicken", 1);
    expect(
      glassOf({
        kind: "present",
        catalogKey: "chicken",
        item: chicken,
        orange: true,
      }),
    ).toEqual({ color: chicken.color, fill: 1, urgent: true });
  });

  test("un produit qui manque est un verre vide de la couleur du produit", () => {
    expect(
      glassOf({ kind: "missing", catalogKey: "leeks", listed: null }),
    ).toEqual({ color: productColor("leeks"), fill: 0, urgent: false });
  });

  test("déjà dans le panier, il est plein ; encore à prendre, vide", () => {
    const taken = item("leeks", 5, { state: "taken" });
    const buy = item("leeks", 5, { state: "buy" });
    expect(
      glassOf({ kind: "missing", catalogKey: "leeks", listed: taken })?.fill,
    ).toBe(1);
    expect(
      glassOf({ kind: "missing", catalogKey: "leeks", listed: buy })?.fill,
    ).toBe(0);
  });
});
