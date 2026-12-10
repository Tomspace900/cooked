import type { Item, ViewRow } from "@/data/items";
import { itemsOf } from "@/data/itemView";
import { SHELF_LIFE_DAYS } from "@/design/tokens";
import type { FieldNotice } from "@/engine/useField";
import { CATALOG } from "../../__tests__/catalogFixture";
import { buildDemoRows } from "../demoSeed";
import {
  addedAtHome,
  DAY_MS,
  daysLeftOf,
  expiresAfterStow,
  itemNames,
  shelfDaysOf,
  shortDate,
  toFieldItem,
  type WriteContext,
  writesFor,
} from "../fieldItems";

// Mercredi 4 novembre 2026, midi.
const NOW = new Date(2026, 10, 4, 12).getTime();

const onions: ViewRow = {
  catalogKey: "onions",
  list: {
    state: "taken",
    why: { source: "recipe", at: 1, recipe: "quiche" },
    updatedAt: 1,
  },
};
const laundry: ViewRow = {
  catalogKey: "laundry",
  list: { state: "buy", why: { source: "added", at: 1 }, updatedAt: 1 },
};
const rice: ViewRow = {
  catalogKey: "rice",
  home: {
    quantity: 0.4,
    expiresAt: NOW + 120 * DAY_MS,
    since: 1,
    why: { source: "shopping", at: 1 },
    updatedAt: 1,
  },
};
const ROWS = new Map([onions, laundry, rice].map((r) => [r.catalogKey, r]));

const ctx: WriteContext = {
  now: NOW,
  row: (key) => ROWS.get(key),
  catalog: CATALOG,
};

/** La bulle d'une partie de ligne, telle que le champ la montre. */
function itemOf(row: ViewRow, state?: Item["state"]): Item {
  const item = itemsOf([row], CATALOG)[0]!;
  return state ? { ...item, state } : item;
}

/** Un événement du champ sur la bulle d'une ligne, après le geste. */
function notice(
  kind: FieldNotice["kind"],
  row: ViewRow,
  state?: Item["state"],
): FieldNotice {
  return { kind, bubble: toFieldItem(itemOf(row, state), NOW, CATALOG) };
}

describe("writesFor", () => {
  it("writes a touch at the store as an intention on the product's line", () => {
    expect(
      writesFor(notice("taken", laundry, "taken"), ctx, null).writes,
    ).toEqual([{ catalogKey: "laundry", intent: { kind: "take" } }]);
  });

  it("stows a bought product with its date and an honest reason, and the ghost knows the line before (D-031, D-165)", () => {
    const result = writesFor(notice("bought", onions, "have"), ctx, null);
    expect([result.writes, result.restore]).toEqual([
      [
        {
          catalogKey: "onions",
          intent: {
            kind: "stow",
            arrival: {
              why: { source: "shopping", at: NOW },
              expiresAt: NOW + SHELF_LIFE_DAYS.produce * DAY_MS,
            },
          },
        },
      ],
      {
        catalogKey: "onions",
        intent: { kind: "restore", list: onions.list },
      },
    ]);
  });

  it("stows a household product at home without a date (D-069)", () => {
    const [write] = writesFor(
      notice("bought", laundry, "have"),
      ctx,
      null,
    ).writes;
    expect(write?.intent).toEqual({
      kind: "stow",
      arrival: { why: { source: "shopping", at: NOW } },
    });
  });

  it("sends a finished reserve back to the list, and the ghost puts it back and erases its trace (D-028, D-168)", () => {
    const result = writesFor(notice("emptied", rice, "buy"), ctx, null);
    const undo = writesFor(
      { kind: "revived", bubble: null },
      ctx,
      result.restore!,
    );
    expect([result.writes, undo.writes]).toEqual([
      [
        {
          catalogKey: "rice",
          intent: {
            kind: "end",
            ending: "finished",
            relist: { source: "finished", at: NOW },
          },
        },
      ],
      [
        {
          catalogKey: "rice",
          intent: { kind: "restore", home: rice.home, endedAt: NOW },
        },
      ],
    ]);
  });

  it("sends an opened reserve, shown like a fresh product, back to the list when finished (D-183)", () => {
    const catalog = CATALOG.map((p) =>
      p.key === "rice" ? { ...p, isReserve: true } : p,
    );
    const [write] = writesFor(
      notice("finished", rice),
      { ...ctx, catalog },
      null,
    ).writes;
    expect(write?.intent).toEqual({
      kind: "end",
      ending: "finished",
      relist: { source: "finished", at: NOW },
    });
  });

  it("lists a rebuy on the product's line: the empty glass is its list bubble", () => {
    expect(writesFor(notice("rebuy", rice), ctx, null).writes).toEqual([
      {
        catalogKey: "rice",
        intent: { kind: "list", why: { source: "rebuy", at: NOW } },
      },
    ]);
  });

  it("takes a thrown list bubble off the list, without a trace (D-169)", () => {
    const result = writesFor(notice("removed", laundry), ctx, null);
    expect([result.writes[0]?.intent, result.restore?.intent]).toEqual([
      { kind: "unlist" },
      { kind: "restore", list: laundry.list },
    ]);
  });

  it("writes nothing for a product it does not know, or a ghost already gone", () => {
    expect([
      writesFor(notice("taken", { ...onions, catalogKey: "nobody" }), ctx, null)
        .writes,
      writesFor({ kind: "revived", bubble: null }, ctx, null).writes,
    ]).toEqual([[], []]);
  });
});

describe("items in the field", () => {
  it("counts the days left from the date, started days included", () => {
    expect([
      daysLeftOf({ expiresAt: NOW + DAY_MS / 2 }, NOW),
      daysLeftOf({ expiresAt: NOW + 3 * DAY_MS }, NOW),
      daysLeftOf({ expiresAt: NOW - DAY_MS }, NOW),
    ]).toEqual([1, 3, 0]);
  });

  it("names a catalog product in the phone's language and keeps a typed word as is", () => {
    const typed: Item = {
      ...itemOf(laundry),
      key: "text:zorglub:list",
      catalogKey: "text:zorglub",
      text: "Zorglub",
    };
    const all = [itemOf(onions), typed];
    const en = itemNames(
      (catalogKey, part) => all.find((i) => i.key === `${catalogKey}:${part}`),
      "en",
      CATALOG,
      () => undefined,
    );
    expect([
      en.short({ key: "onions:list", catalogKey: "onions", state: "buy" }),
      en.full({ key: typed.key, catalogKey: typed.catalogKey, state: "buy" }),
      en.short({ key: "onions:home-re7", state: "buy" }),
    ]).toEqual(["Onions", "Zorglub", "Onions"]);
  });

  it("says why from the structured reason, and an opened product says when it was opened (D-167, D-182)", () => {
    const opened: ViewRow = {
      catalogKey: "milk",
      home: { ...rice.home!, openedAt: NOW - DAY_MS },
    };
    // Le lait se garde 10 jours une fois ouvert : son ouverture compte (D-179).
    const catalog = CATALOG.map((p) =>
      p.key === "milk" ? { ...p, openedShelfLifeDays: 10 } : p,
    );
    const all = itemsOf([onions, opened], catalog);
    const fr = itemNames(
      (catalogKey, part) => all.find((i) => i.key === `${catalogKey}:${part}`),
      "fr",
      catalog,
      (key) => (key === "quiche" ? "quiche lorraine" : undefined),
    );
    expect([
      fr.why({ key: "onions:list", catalogKey: "onions", state: "taken" }),
      fr.why({ key: "milk:home", catalogKey: "milk", state: "have" }),
    ]).toEqual(["Pour quiche lorraine", "Ouvert le 03/11"]);
  });

  it("writes short dates day first", () => {
    expect(shortDate(NOW)).toBe("04/11");
  });
});

describe("buildDemoRows (D-034, D-164)", () => {
  it("gives each demo product one line, at home and on the list at once when both", () => {
    const rows = buildDemoRows(NOW);
    const mozzarella = rows.find((r) => r.catalogKey === "mozzarella");
    // 40 bulles, comme la mesure de chauffe de référence (D-040).
    expect(itemsOf(rows, CATALOG)).toHaveLength(40);
    expect([
      new Set(rows.map((r) => r.catalogKey)).size === rows.length,
      mozzarella?.home !== undefined && mozzarella.list !== undefined,
      rows.find((r) => r.catalogKey === "chicken")?.home?.why.source,
      rows.filter((r) => !r.home && !r.list).length,
    ]).toEqual([true, true, "shopping", 0]);
  });
});

describe("addedAtHome (D-069)", () => {
  const typed = { aisle: "produce" as const };

  it("puts the product at home, added today, dated like a stowed purchase", () => {
    expect(addedAtHome(typed, NOW)).toEqual({
      kind: "have",
      arrival: {
        why: { source: "added", at: NOW },
        expiresAt: NOW + SHELF_LIFE_DAYS.produce * DAY_MS,
      },
    });
  });

  it("gives a household product no date, and a product its own shelf life", () => {
    const at = (intent: ReturnType<typeof addedAtHome>) =>
      intent.kind === "have" ? intent.arrival.expiresAt : null;
    expect([
      at(addedAtHome({ aisle: "household" }, NOW)),
      at(addedAtHome({ aisle: "meat", shelfLifeDays: 21 }, NOW)),
    ]).toEqual([undefined, NOW + 21 * DAY_MS]);
  });
});

describe("toFieldItem at home (D-069, D-179)", () => {
  it("shows an opened reserve like a fresh product, with its date (D-183)", () => {
    const catalog = CATALOG.map((p) =>
      p.key === "rice" ? { ...p, isReserve: true, openedShelfLifeDays: 5 } : p,
    );
    const opened = { ...rice, home: { ...rice.home!, openedAt: NOW } };
    const shown = (row: ViewRow) =>
      toFieldItem(itemsOf([row], catalog)[0]!, NOW, catalog);
    expect([
      [shown(rice).isReserve, shown(rice).daysLeft],
      [shown(opened).isReserve, shown(opened).daysLeft],
    ]).toEqual([
      [true, 120],
      [false, 5],
    ]);
  });

  it("takes the place and the staple size from the product, or the aisle's default place", () => {
    const pick = (row: ViewRow) => {
      const b = toFieldItem(itemOf(row), NOW, CATALOG);
      return [b.place, b.staple];
    };
    expect([
      pick({ ...onions, list: undefined, home: rice.home }),
      pick({ ...rice, catalogKey: "salt" }),
      pick({ ...rice, catalogKey: "text:kombucha", text: "Kombucha" }),
    ]).toEqual([
      ["basket", false],
      ["spices", true],
      ["cupboard", false],
    ]);
  });

  it("moves an opened product to where it keeps once opened", () => {
    const catalog = CATALOG.map((p) =>
      p.key === "rice"
        ? { ...p, openedShelfLifeDays: 5, openedPlace: "fridge" as const }
        : p,
    );
    const opened = { ...rice, home: { ...rice.home!, openedAt: NOW } };
    expect(
      toFieldItem(itemsOf([opened], catalog)[0]!, NOW, catalog).place,
    ).toBe("fridge");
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

  it("dates a bought product from the catalog's shelf life", () => {
    const bought = writesFor(
      notice("bought", onions, "have"),
      {
        ...ctx,
        catalog: CATALOG.map((p) =>
          p.key === "onions" ? { ...p, shelfLifeDays: 30 } : p,
        ),
      },
      null,
    );
    const intent = bought.writes[0]?.intent;
    expect(intent?.kind === "stow" && intent.arrival.expiresAt).toBe(
      NOW + 30 * DAY_MS,
    );
  });

  it("gives a field bubble the days it gets once stowed", () => {
    const withShelf = CATALOG.map((p) =>
      p.key === "onions" ? { ...p, shelfLifeDays: 30 } : p,
    );
    expect([
      toFieldItem(itemOf(onions), NOW, withShelf).shelfDays,
      toFieldItem(itemOf(onions), NOW, CATALOG).shelfDays,
      toFieldItem(itemOf(laundry), NOW, CATALOG).shelfDays,
    ]).toEqual([30, SHELF_LIFE_DAYS.produce, 999]);
  });
});
