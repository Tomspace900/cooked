import { dishScene, dropLabelWidths, dropPlaces } from "../dishScene";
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

describe("dropPlaces : un arc sous le noyau, autant de gouttes que d'ingrédients principaux", () => {
  const round = (places: { x: number; y: number }[]) =>
    places.map((p) => [Math.round(p.x), Math.round(p.y)]);

  test("trois gouttes gardent les places de la capture 01", () => {
    expect(round(dropPlaces(3))).toEqual([
      [113, 428],
      [195, 458],
      [277, 428],
    ]);
  });

  test("une goutte est en bas, au centre ; l'arc reste symétrique et tient sous le noyau", () => {
    expect(round(dropPlaces(1))).toEqual([[195, 458]]);
    [2, 4, 5, 6].forEach((count) => {
      const places = dropPlaces(count);
      expect(places).toHaveLength(count);
      places.forEach((p, i) => {
        const mirror = places[count - 1 - i]!;
        expect(Math.round(p.x + mirror.x)).toBe(2 * 195);
        expect(p.y).toBeGreaterThan(330);
      });
    });
  });
});

describe("dropLabelWidths : les textes de deux gouttes voisines ne se chevauchent pas", () => {
  test("trois gouttes, décalées en hauteur, gardent toute la largeur", () => {
    expect(dropLabelWidths(dropPlaces(3))).toEqual([100, 100, 100]);
  });

  test("les deux gouttes du milieu d'un arc de quatre, à la même hauteur, se partagent l'écart", () => {
    const places = dropPlaces(4);
    const widths = dropLabelWidths(places);
    expect(widths[0]).toBe(100);
    expect(widths[3]).toBe(100);
    const gap = places[2]!.x - places[1]!.x;
    expect(widths[1]).toBeCloseTo(gap - 6);
    expect(widths[1]! + 6).toBeLessThanOrEqual(gap);
  });
});
