import type { Item } from "../items";
import { applyPending, type PendingWrite, withoutConfirmed } from "../outbox";

const milk: Item = {
  clientId: "milk",
  catalogKey: "milk",
  aisle: "dairy",
  state: "buy",
  color: "#F4F4EE",
  quantity: 0,
  isReserve: true,
  why: "Tu me l’as dit",
  source: "told",
  updatedAt: 100,
};

const take = (id: string, at: number): PendingWrite => ({
  id,
  kind: "update",
  clientId: "milk",
  patch: { state: "taken" },
  updatedAt: at,
});

describe("applyPending", () => {
  it("replays the writes in order on top of the last known list", () => {
    const writes: PendingWrite[] = [
      take("w1", 200),
      {
        id: "w2",
        kind: "update",
        clientId: "milk",
        patch: { state: "buy" },
        updatedAt: 300,
      },
      take("w3", 400),
    ];
    expect(
      applyPending([milk], writes).map((i) => [i.state, i.updatedAt]),
    ).toEqual([["taken", 400]]);
  });

  it("never creates the same item twice, even when the creation is replayed after Convex took it", () => {
    const create: PendingWrite = {
      id: "w1",
      kind: "create",
      item: { ...milk, clientId: "eggs", catalogKey: "eggs" },
      updatedAt: 200,
    };
    const confirmed: Item = {
      ...milk,
      clientId: "eggs",
      catalogKey: "eggs",
      updatedAt: 200,
    };
    expect([
      applyPending([milk], [create, create]).length,
      applyPending([milk, confirmed], [create]).length,
    ]).toEqual([2, 2]);
  });

  it("shows an item created offline, then changed offline", () => {
    const writes: PendingWrite[] = [
      {
        id: "w1",
        kind: "create",
        item: { ...milk, clientId: "eggs", catalogKey: "eggs" },
        updatedAt: 200,
      },
      {
        id: "w2",
        kind: "update",
        clientId: "eggs",
        patch: { state: "taken" },
        updatedAt: 250,
      },
    ];
    expect(applyPending([], writes).map((i) => [i.clientId, i.state])).toEqual([
      ["eggs", "taken"],
    ]);
  });

  it("lets the latest change win: an older write replayed late changes nothing", () => {
    const newer: Item = { ...milk, state: "taken", updatedAt: 500 };
    expect(applyPending([newer], [take("old", 300)])[0]).toEqual(newer);
    expect(
      applyPending(
        [newer],
        [
          {
            id: "old",
            kind: "update",
            clientId: "milk",
            patch: { state: "buy" },
            updatedAt: 300,
          },
        ],
      )[0]?.state,
    ).toBe("taken");
  });

  it("drops removed items from the list and brings them back when the ghost is touched", () => {
    const remove: PendingWrite = {
      id: "w1",
      kind: "update",
      clientId: "milk",
      patch: { removedAt: 200 },
      updatedAt: 200,
    };
    const undo: PendingWrite = {
      id: "w2",
      kind: "update",
      clientId: "milk",
      patch: { removedAt: null },
      updatedAt: 250,
    };
    expect([
      applyPending([milk], [remove]).length,
      applyPending([milk], [remove, undo]).length,
    ]).toEqual([0, 1]);
  });

  it("clears an estimated date with null", () => {
    const dated: Item = { ...milk, state: "have", expiresAt: 999 };
    const write: PendingWrite = {
      id: "w1",
      kind: "update",
      clientId: "milk",
      patch: { expiresAt: null },
      updatedAt: 200,
    };
    expect(applyPending([dated], [write])[0]?.expiresAt).toBeUndefined();
  });
});

describe("withoutConfirmed", () => {
  it("keeps only the writes Convex has not confirmed, in order", () => {
    expect(
      withoutConfirmed(
        [take("w1", 1), take("w2", 2), take("w3", 3)],
        new Set(["w1", "w3"]),
      ).map((w) => w.id),
    ).toEqual(["w2"]);
  });
});
