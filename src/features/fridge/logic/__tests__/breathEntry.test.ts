import { CATALOG } from "../../__tests__/catalogFixture";
import { breathDrops, breathEntry, productEntry } from "../breathEntry";
import { productName } from "../matcher";

const listed = [
  { catalogKey: "tissues", state: "buy" as const },
  { catalogKey: "milk", state: "taken" as const },
  { catalogKey: "eggs", state: "have" as const },
];

describe("breathDrops", () => {
  it("offers Tissues for « kle », with a ✓ when it is already on the list", () => {
    const [drop] = breathDrops("kle", listed, CATALOG);
    expect([
      productName(drop!.product, "fr", true),
      productName(drop!.product, "en", true),
      drop!.listed,
    ]).toEqual(["Mouchoirs", "Tissues", true]);
  });

  it("offers everyday products when nothing is typed, leaving out those already on the list", () => {
    expect(breathDrops("", listed, CATALOG).map((d) => d.product.key)).toEqual([
      "toiletPaper",
      "eggs",
      "dishSoap",
    ]);
  });

  it("never offers more than three drops", () => {
    expect(breathDrops("p", [], CATALOG).length).toBe(3);
  });
});

describe("breathEntry", () => {
  it("adds Tissues to Home & care for « kle » on an empty list", () => {
    expect(breathEntry("kle", [], CATALOG)).toEqual({
      kind: "added",
      typed: expect.objectContaining({
        catalogKey: "tissues",
        aisle: "household",
      }),
    });
  });

  it("puts an unknown word in the grocery aisle, as typed", () => {
    expect(breathEntry("zorglub", [], CATALOG)).toEqual({
      kind: "unknown",
      typed: expect.objectContaining({ text: "Zorglub", aisle: "grocery" }),
    });
  });

  it("says when a product, or a typed word, is already on the list", () => {
    expect([
      breathEntry("kle", listed, CATALOG)?.kind,
      breathEntry("Zorglub", [{ text: "zorglub", state: "buy" }], CATALOG)
        ?.kind,
      breathEntry("   ", listed, CATALOG),
    ]).toEqual(["duplicate", "duplicate", null]);
  });

  it("adds a touched drop as it is", () => {
    const butter = CATALOG.find((p) => p.key === "butter")!;
    expect([
      productEntry(butter, listed).kind,
      productEntry(CATALOG[1]!, listed).kind,
    ]).toEqual(["added", "duplicate"]);
  });
});
