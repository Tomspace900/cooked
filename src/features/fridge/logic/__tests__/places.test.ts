import type { Item } from "@/data/items";
import { CATALOG } from "../../__tests__/catalogFixture";
import { movedItems } from "../places";

const item = (catalogKey: string, state: Item["state"]): Item => ({
  key: `${catalogKey}:${state === "have" ? "home" : "list"}`,
  catalogKey,
  aisle: "produce",
  state,
  color: "#F5E356",
  quantity: 1,
  isReserve: false,
  why: { source: "told", at: 0 },
});

describe("movedItems", () => {
  const lemons = item("lemons", "have");
  const listed = item("lemons", "buy");
  const onions = item("onions", "have");
  const moved = CATALOG.map((p) =>
    p.key === "lemons" ? { ...p, place: "basket" as const } : p,
  );

  it("finds the items at home whose product changed place", () => {
    expect(movedItems([lemons, listed, onions], CATALOG, moved)).toEqual([
      lemons,
    ]);
  });

  it("finds nothing when the catalog keeps every place", () => {
    expect(movedItems([lemons, onions], CATALOG, [...CATALOG])).toEqual([]);
  });

  it("moves an opened product whose place once opened changed (D-179)", () => {
    const openedAt = CATALOG.map((p) =>
      p.key === "lemons" ? { ...p, openedPlace: "cupboard" as const } : p,
    );
    expect(
      movedItems([{ ...lemons, openedAt: 1 }, lemons], CATALOG, openedAt),
    ).toEqual([{ ...lemons, openedAt: 1 }]);
  });
});
