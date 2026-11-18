import type { Item } from "@/data/items";
import { SHELF_LIFE_DAYS } from "@/design/tokens";
import type { FieldNotice } from "@/engine/useField";
import { DEMO_ITEMS } from "@/features/fridge/data/demoItems";
import { CATALOG } from "../../__tests__/catalogFixture";
import { buildDemoItems } from "../demoSeed";
import {
  DAY_MS,
  daysLeftOf,
  expiresAfterStow,
  itemNames,
  shelfDaysOf,
  shortDate,
  toFieldItem,
  toldAtHome,
  type WriteContext,
  writesFor,
} from "../fieldItems";

// Mercredi 4 novembre 2026, midi.
const NOW = new Date(2026, 10, 4, 12).getTime();

const onions: Item = {
  clientId: "c-onions",
  catalogKey: "onions",
  aisle: "produce",
  state: "taken",
  color: "#E9C27A",
  quantity: 0,
  isReserve: false,
  why: "Pour ta quiche",
  source: "recipe",
  updatedAt: 1,
};
const laundry: Item = {
  ...onions,
  clientId: "c-laundry",
  catalogKey: "laundry",
  aisle: "household",
  state: "buy",
};
const rice: Item = {
  ...onions,
  clientId: "c-rice",
  catalogKey: "rice",
  aisle: "grocery",
  state: "have",
  quantity: 0.4,
  isReserve: true,
  expiresAt: NOW + 120 * DAY_MS,
  why: "Tu en as presque toujours",
  source: "habit",
};
const ITEMS = new Map([onions, laundry, rice].map((i) => [i.clientId, i]));

const ctx: WriteContext = {
  locale: "fr",
  now: NOW,
  find: (key) => ITEMS.get(key),
  newId: () => "c-new",
  catalog: CATALOG,
};

/** Un événement du champ sur la bulle d'un item, après le geste. */
function notice(
  kind: FieldNotice["kind"],
  item: Item,
  after: Partial<Item> = {},
): FieldNotice {
  return { kind, bubble: toFieldItem({ ...item, ...after }, NOW, CATALOG) };
}

describe("writesFor", () => {
  it("writes the cart state as it is after a touch at the store", () => {
    expect(
      writesFor(notice("taken", laundry, { state: "taken" }), ctx, null).writes,
    ).toEqual([
      { kind: "update", clientId: "c-laundry", patch: { state: "taken" } },
    ]);
  });

  it("puts a bought item away with its aisle's estimated date and an honest reason (D-027, D-031, D-033)", () => {
    const result = writesFor(
      notice("bought", onions, { state: "have" }),
      ctx,
      null,
    );
    expect(result.writes).toEqual([
      {
        kind: "update",
        clientId: "c-onions",
        patch: {
          state: "have",
          quantity: 1,
          expiresAt: NOW + SHELF_LIFE_DAYS.produce * DAY_MS,
          why: "Coché au magasin le 04/11",
          source: "shopping",
        },
      },
    ]);
    expect(result.restore?.patch).toMatchObject({
      state: "taken",
      removedAt: null,
    });
  });

  it("puts a bought household item away at home, without a date (D-069)", () => {
    expect(
      writesFor(notice("bought", laundry, { state: "have" }), ctx, null).writes,
    ).toEqual([
      {
        kind: "update",
        clientId: "c-laundry",
        patch: {
          state: "have",
          quantity: 1,
          expiresAt: null,
          why: "Coché au magasin le 04/11",
          source: "shopping",
        },
      },
    ]);
  });

  it("sends a finished reserve back to the list, and the ghost knows how to put it back (D-028)", () => {
    const result = writesFor(
      notice("emptied", rice, { state: "buy" }),
      ctx,
      null,
    );
    expect(result.writes[0]).toEqual({
      kind: "update",
      clientId: "c-rice",
      patch: {
        state: "buy",
        quantity: 0,
        expiresAt: null,
        why: "Fini le 04/11",
        source: "told",
      },
    });
    const undo = writesFor(
      { kind: "revived", bubble: null },
      ctx,
      result.restore!,
    );
    expect(undo.writes).toEqual([
      {
        kind: "update",
        clientId: "c-rice",
        patch: {
          state: "have",
          aisle: "grocery",
          quantity: 0.4,
          expiresAt: NOW + 120 * DAY_MS,
          why: "Tu en as presque toujours",
          source: "habit",
          removedAt: null,
        },
      },
    ]);
  });

  it("creates the empty glass of a rebuy as a new item, linked to the bubble the field spawned", () => {
    const result = writesFor(
      { ...notice("rebuy", rice), spawnedKey: "c-rice-re41" },
      ctx,
      null,
    );
    expect([result.alias, result.writes[0]]).toEqual([
      { key: "c-rice-re41", clientId: "c-new" },
      {
        kind: "create",
        item: expect.objectContaining({
          clientId: "c-new",
          catalogKey: "rice",
          state: "buy",
          quantity: 0,
          why: "Tu as voulu le racheter",
        }),
      },
    ]);
  });

  it("writes nothing for a bubble it does not know, or a ghost already gone", () => {
    expect([
      writesFor(notice("taken", { ...onions, clientId: "nobody" }), ctx, null)
        .writes,
      writesFor({ kind: "revived", bubble: null }, ctx, null).writes,
    ]).toEqual([[], []]);
  });
});

describe("items in the field", () => {
  it("counts the days left from the estimated date, started days included", () => {
    expect([
      daysLeftOf({ expiresAt: NOW + DAY_MS / 2 }, NOW),
      daysLeftOf({ expiresAt: NOW + 3 * DAY_MS }, NOW),
      daysLeftOf({ expiresAt: NOW - DAY_MS }, NOW),
    ]).toEqual([1, 3, 0]);
  });

  it("names a catalog product in the phone's language and keeps a typed word as is", () => {
    const typed: Item = {
      ...onions,
      clientId: "c-typed",
      catalogKey: undefined,
      text: "Zorglub",
    };
    const all = new Map([onions, typed].map((i) => [i.clientId, i]));
    const en = itemNames((key) => all.get(key), "en", CATALOG);
    expect([
      en.short("c-onions"),
      en.full("c-typed"),
      en.short("c-onions-re7"),
    ]).toEqual(["Onions", "Zorglub", "Onions"]);
  });

  it("writes short dates day first", () => {
    expect(shortDate(NOW)).toBe("04/11");
  });
});

describe("buildDemoItems (D-034)", () => {
  it("plays the 40 demo bubbles with unique ids, reasons written in the phone's language", () => {
    let n = 0;
    const fr = buildDemoItems("fr", NOW, () => `id${n++}`);
    const en = buildDemoItems("en", NOW, () => `id${n++}`);
    const chicken = DEMO_ITEMS.findIndex((b) => b.key === "chicken");
    expect([
      fr.length,
      new Set([...fr, ...en].map((i) => i.clientId)).size,
      fr[chicken]?.why,
      en[chicken]?.why,
      fr[chicken]?.catalogKey,
    ]).toEqual([
      40,
      80,
      "Coché au magasin le 31/10",
      "Checked off at the store on 31/10",
      "chicken",
    ]);
  });

  it("keeps a product missing from the catalog as text, and dates only what is in the fridge", () => {
    const demo = buildDemoItems("fr", NOW, () => "x");
    const oil = demo[DEMO_ITEMS.findIndex((b) => b.key === "oil")]!;
    expect([
      oil.catalogKey,
      oil.text,
      demo.filter((i) => i.state !== "have" && i.expiresAt !== undefined)
        .length,
    ]).toEqual([undefined, "Huile d’olive", 0]);
  });
});

describe("toldAtHome (D-069)", () => {
  const typed = {
    catalogKey: "onions",
    aisle: "produce" as const,
    color: "#E9C27A",
    isReserve: false,
  };

  it("creates the item at home, told today, dated like a stowed purchase", () => {
    expect(toldAtHome(typed, undefined, ctx)).toEqual({
      kind: "create",
      item: {
        clientId: "c-new",
        catalogKey: "onions",
        text: undefined,
        aisle: "produce",
        state: "have",
        color: "#E9C27A",
        quantity: 1,
        isReserve: false,
        expiresAt: NOW + SHELF_LIFE_DAYS.produce * DAY_MS,
        why: "Tu me l’as dit le 04/11",
        source: "told",
      },
    });
  });

  it("moves a product already on the list home, as if bought", () => {
    expect(toldAtHome(typed, onions, { ...ctx, locale: "en" })).toEqual({
      kind: "update",
      clientId: "c-onions",
      patch: {
        state: "have",
        quantity: 1,
        expiresAt: NOW + SHELF_LIFE_DAYS.produce * DAY_MS,
        why: "You told me on 04/11",
        source: "told",
      },
    });
  });

  it("gives a household item no date", () => {
    const write = toldAtHome(
      { ...typed, catalogKey: "laundry", aisle: "household" },
      undefined,
      ctx,
    );
    expect(write.kind === "create" && write.item.expiresAt).toBeUndefined();
  });
});

describe("toFieldItem at home (D-069)", () => {
  it("takes the place and the staple size from the product, or the aisle's default place", () => {
    const pick = (item: Item) => {
      const b = toFieldItem(item, NOW, CATALOG);
      return [b.place, b.staple];
    };
    expect([
      pick(onions),
      pick({ ...rice, catalogKey: "salt" }),
      pick({ ...rice, catalogKey: undefined, text: "Kombucha" }),
      pick({ ...rice, catalogKey: "notInCatalog" }),
    ]).toEqual([
      ["basket", false],
      ["spices", true],
      ["cupboard", false],
      ["cupboard", false],
    ]);
  });
});

describe("shelf life of a stowed product (D-089)", () => {
  it("uses the product's own shelf life, else its aisle's", () => {
    expect([
      shelfDaysOf("meat", { shelfLifeDays: 21 }),
      shelfDaysOf("meat", { shelfLifeDays: undefined }),
      shelfDaysOf("produce", undefined),
      shelfDaysOf("household", undefined),
    ]).toEqual([21, SHELF_LIFE_DAYS.meat, SHELF_LIFE_DAYS.produce, 0]);
  });

  it("dates a stowed product from its shelf life, and gives no date without one", () => {
    expect([
      expiresAfterStow("meat", NOW, { shelfLifeDays: 21 }),
      expiresAfterStow("meat", NOW),
      expiresAfterStow("household", NOW),
    ]).toEqual([
      NOW + 21 * DAY_MS,
      NOW + SHELF_LIFE_DAYS.meat * DAY_MS,
      undefined,
    ]);
  });

  it("dates a product told at home from its own shelf life", () => {
    const write = toldAtHome(
      {
        catalogKey: "chorizo",
        aisle: "meat",
        color: "#B5452E",
        isReserve: false,
        shelfLifeDays: 21,
      },
      undefined,
      ctx,
    );
    expect(write.kind === "create" && write.item.expiresAt).toBe(
      NOW + 21 * DAY_MS,
    );
  });

  it("dates a bought product from the catalog's shelf life", () => {
    const bought = writesFor(
      notice("bought", onions, { state: "have" }),
      {
        ...ctx,
        catalog: CATALOG.map((p) =>
          p.key === "onions" ? { ...p, shelfLifeDays: 30 } : p,
        ),
      },
      null,
    );
    const write = bought.writes[0];
    expect(write?.kind === "update" && write.patch.expiresAt).toBe(
      NOW + 30 * DAY_MS,
    );
  });

  it("gives a field bubble the days it gets once stowed", () => {
    const withShelf = CATALOG.map((p) =>
      p.key === "onions" ? { ...p, shelfLifeDays: 30 } : p,
    );
    expect([
      toFieldItem(onions, NOW, withShelf).shelfDays,
      toFieldItem(onions, NOW, CATALOG).shelfDays,
      toFieldItem(laundry, NOW, CATALOG).shelfDays,
    ]).toEqual([30, SHELF_LIFE_DAYS.produce, 999]);
  });
});
