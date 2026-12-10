import type { Row } from "@/features/fridge/logic/rows";
import type { ViewRow } from "../itemView";
import {
  applyPending,
  type PendingWrite,
  targetOf,
  withoutConfirmed,
} from "../outbox";

const milk: Row = {
  catalogKey: "milk",
  list: {
    state: "buy",
    why: { source: "told", at: 50 },
    updatedAt: 100,
  },
};

const write = (
  id: string,
  intent: PendingWrite["intent"],
  at: number,
  target: Pick<PendingWrite, "catalogKey" | "text"> = { catalogKey: "milk" },
): PendingWrite => ({ id, ...target, intent, at });

describe("applyPending", () => {
  it("replays the writes in order on top of the last known lines", () => {
    const writes: PendingWrite[] = [
      write("w1", { kind: "take" }, 200),
      write("w2", { kind: "untake" }, 300),
      write("w3", { kind: "take" }, 400),
    ];
    expect(
      applyPending([milk], writes).map((r) => [
        r.list?.state,
        r.list?.updatedAt,
      ]),
    ).toEqual([["taken", 400]]);
  });

  it("lets the latest change win: an older write replayed late changes nothing", () => {
    const known: Row = { ...milk, list: { ...milk.list!, updatedAt: 500 } };
    expect(
      applyPending([known], [write("w1", { kind: "take" }, 200)])[0]!.list
        ?.state,
    ).toBe("buy");
  });

  it("never lists the same product twice, even when the write is replayed after Convex took it", () => {
    const list = write(
      "w1",
      { kind: "list", why: { source: "added", at: 200 } },
      200,
      { catalogKey: "eggs" },
    );
    expect([
      applyPending([milk], [list, list]).length,
      applyPending([milk], [list, list]).find((r) => r.catalogKey === "eggs")
        ?.list?.why.source,
    ]).toEqual([2, "added"]);
  });

  it("shows a word typed offline under its own key, with its text, until Convex names it", () => {
    const typed = write(
      "w1",
      { kind: "list", why: { source: "added", at: 200 } },
      200,
      { text: "Ail des ours" },
    );
    const shown: ViewRow[] = applyPending([], [typed]);
    const named = applyPending([], [typed], {
      aliases: new Map([["text:ail des ours", "wildGarlic"]]),
    });
    expect([
      shown.map((r) => [r.catalogKey, r.text]),
      named.map((r) => [r.catalogKey, r.text]),
    ]).toEqual([
      [["text:ail des ours", "Ail des ours"]],
      [["wildGarlic", undefined]],
    ]);
  });

  it("stows a bought product at home and brings it back to the list when the ghost is touched", () => {
    const stow = write(
      "w1",
      {
        kind: "stow",
        arrival: { why: { source: "shopping", at: 200 }, expiresAt: 900 },
      },
      200,
    );
    const restore = write("w2", { kind: "restore", list: milk.list }, 210);
    expect([
      applyPending([milk], [stow]).map((r) => [
        r.home?.expiresAt,
        r.list === undefined,
      ]),
      applyPending([milk], [stow, restore]).map((r) => [
        r.home === undefined,
        r.list?.state,
      ]),
    ]).toEqual([[[900, true]], [[true, "buy"]]]);
  });

  it("drops a line left with nothing at home nor on the list", () => {
    expect(
      applyPending([milk], [write("w1", { kind: "unlist" }, 200)]),
    ).toEqual([]);
  });
});

describe("targetOf", () => {
  it("aims at the product key, the key Convex gave the typed word, or the word itself", () => {
    const aliases = new Map([["text:ail", "garlic"]]);
    expect([
      targetOf({ catalogKey: "milk" }, aliases),
      targetOf({ text: "Ail" }, aliases),
      targetOf({ text: "Cèpes" }, aliases),
    ]).toEqual(["milk", "garlic", "text:cepes"]);
  });
});

describe("withoutConfirmed", () => {
  it("keeps only the writes Convex has not confirmed, in order", () => {
    const writes = [
      write("a", { kind: "take" }, 1),
      write("b", { kind: "untake" }, 2),
      write("c", { kind: "take" }, 3),
    ];
    expect(withoutConfirmed(writes, new Set(["b"])).map((w) => w.id)).toEqual([
      "a",
      "c",
    ]);
  });
});
