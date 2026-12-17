import { CATALOG } from "../../__tests__/catalogFixture";
import { agentDrops, productEntry } from "../agentEntry";
import { productName } from "../matcher";

const listed = [
  { catalogKey: "tissues", state: "buy" as const },
  { catalogKey: "milk", state: "taken" as const },
  { catalogKey: "eggs", state: "have" as const },
];

describe("agentDrops", () => {
  it("offers Tissues for « kle », with a ✓ when it is already on the list", () => {
    const [drop] = agentDrops("kle", listed, CATALOG);
    expect([
      productName(drop!.product, "fr", true),
      productName(drop!.product, "en", true),
      drop!.listed,
    ]).toEqual(["Mouchoirs", "Tissues", true]);
  });

  it("offers nothing until something is typed (Thomas, 2026-11-18)", () => {
    expect([
      agentDrops("", listed, CATALOG).length,
      agentDrops("  ", listed, CATALOG).length,
      agentDrops("lai", listed, CATALOG)[0]?.product.key,
    ]).toEqual([0, 0, "milk"]);
  });

  it("never offers more than three drops", () => {
    expect(agentDrops("p", [], CATALOG).length).toBe(3);
  });
});

describe("productEntry", () => {
  it("adds a touched drop as it is", () => {
    const butter = CATALOG.find((p) => p.key === "butter")!;
    expect([
      productEntry(butter, listed).kind,
      productEntry(CATALOG[1]!, listed).kind,
    ]).toEqual(["added", "duplicate"]);
  });

  it("keeps the product's own shelf life on a touched drop (D-089)", () => {
    const milk = {
      ...CATALOG.find((p) => p.key === "milk")!,
      shelfLifeDays: 90,
    };
    expect(productEntry(milk, []).typed.shelfLifeDays).toBe(90);
  });
});
