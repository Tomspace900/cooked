import type { Item } from "@/data/items";
import { CATALOG } from "../../__tests__/catalogFixture";
import { movedItems } from "../places";

const item = (
  clientId: string,
  catalogKey: string,
  state: Item["state"],
): Item => ({
  clientId,
  catalogKey,
  aisle: "produce",
  state,
  color: "#F5E356",
  quantity: 1,
  isReserve: false,
  why: "",
  source: "told",
  updatedAt: 0,
});

describe("movedItems", () => {
  const lemons = item("c-lemons", "lemons", "have");
  const listed = item("c-lemons-list", "lemons", "buy");
  const onions = item("c-onions", "onions", "have");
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

  it("skips an item already taken away", () => {
    expect(movedItems([{ ...lemons, removedAt: 1 }], CATALOG, moved)).toEqual(
      [],
    );
  });
});
