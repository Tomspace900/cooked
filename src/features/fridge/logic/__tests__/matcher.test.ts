import { CATALOG } from "../../data/catalog";
import {
  isAlreadyListed,
  matchProducts,
  normalize,
  productName,
  resolveTyped,
} from "../matcher";

const first = (query: string) => matchProducts(query)[0];

describe("matchProducts", () => {
  it("offers Tissues for « kle », named Mouchoirs in French and Tissues in English (D-032)", () => {
    const tissues = first("kle")!;
    expect([
      tissues.key,
      tissues.aisle,
      productName(tissues, "fr"),
      productName(tissues, "en"),
    ]).toEqual(["tissues", "household", "Mouchoirs", "Tissues"]);
  });

  it("finds Tissues from the English name whatever the phone language", () => {
    expect(first("tis")?.key).toBe("tissues");
  });

  it("ignores case and accents, and reads œ as oe", () => {
    expect([
      first("OEUFS")?.key,
      first("Œuf")?.key,
      first("cafe")?.key,
    ]).toEqual(["eggs", "eggs", "coffee"]);
  });

  it("ranks the exact name first, then names that start with what was typed", () => {
    expect(
      matchProducts("lait")
        .map((p) => p.key)
        .slice(0, 2),
    ).toEqual(["milk", "coconutMilk"]);
  });

  it("understands a longer phrase that starts with a keyword", () => {
    expect(first("poulet fermier")?.key).toBe("chicken");
  });

  it("finds nothing for an empty query or an unknown word", () => {
    expect([matchProducts("  "), matchProducts("zorglub")]).toEqual([[], []]);
  });
});

describe("resolveTyped", () => {
  it("adds the best suggestion, with its aisle and colour", () => {
    expect(resolveTyped("kle")).toEqual({
      catalogKey: "tissues",
      aisle: "household",
      color: "#C9DBF5",
      isReserve: false,
    });
  });

  it("keeps an unknown word as typed and puts it in the grocery aisle", () => {
    expect(resolveTyped(" zorglub ")).toMatchObject({
      text: "Zorglub",
      aisle: "grocery",
    });
  });
});

describe("isAlreadyListed", () => {
  const listed = [
    { catalogKey: "tissues", state: "buy" as const },
    { text: "Zorglub", state: "taken" as const },
    { catalogKey: "milk", state: "have" as const },
    { catalogKey: "rice", state: "buy" as const, removedAt: 1 },
  ];

  it("refuses a product already to grab or in the cart, catalog or typed", () => {
    expect([
      isAlreadyListed(listed, { catalogKey: "tissues" }),
      isAlreadyListed(listed, { text: "zorglub" }),
    ]).toEqual([true, true]);
  });

  it("lets a product in the fridge, or one just removed, go on the list", () => {
    expect([
      isAlreadyListed(listed, { catalogKey: "milk" }),
      isAlreadyListed(listed, { catalogKey: "rice" }),
    ]).toEqual([false, false]);
  });
});

describe("CATALOG", () => {
  it("names every product in both languages, with unique keys", () => {
    const keys = new Set(CATALOG.map((p) => p.key));
    const missing = CATALOG.filter(
      (p) =>
        !p.name.fr || !p.name.en || (p.short && (!p.short.fr || !p.short.en)),
    );
    expect([keys.size, CATALOG.length, missing]).toEqual([57, 57, []]);
  });

  it("matches every product by its own name in both languages", () => {
    const lost = CATALOG.flatMap((p) =>
      (["fr", "en"] as const)
        .filter((locale) => !matchProducts(p.name[locale]).includes(p))
        .map((locale) => `${p.key}:${locale}`),
    );
    expect(lost).toEqual([]);
  });

  it("writes keys in camelCase English and never a dash in a displayed name", () => {
    expect(
      CATALOG.filter(
        (p) =>
          !/^[a-z][a-zA-Z]*$/.test(p.key) ||
          [p.name.fr, p.name.en].some((n) => n.includes("—")),
      ).map((p) => p.key),
    ).toEqual([]);
    expect(normalize("  Crème Épaisse ")).toBe("creme epaisse");
  });
});
