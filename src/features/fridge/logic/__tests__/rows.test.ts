import {
  applyIntent,
  arrive,
  expiryOf,
  type Home,
  type Intent,
  isOpened,
  type Row,
  type Why,
} from "../rows";
import { DAY_MS } from "../shelfLife";

const T0 = Date.UTC(2026, 11, 10, 12);
const at = (days: number) => T0 + days * DAY_MS;
const why = (source: Why["source"], when = T0): Why => ({ source, at: when });

function home(patch: Partial<Home> = {}): Home {
  return {
    quantity: 1,
    since: T0,
    why: why("shopping"),
    updatedAt: T0,
    ...patch,
  };
}

/** Rejoue des écritures dans l'ordre, sur une seule ligne. */
function replay(
  row: Row | undefined,
  writes: Array<[Intent, number]>,
): Row | undefined {
  return writes.reduce<Row | undefined>(
    (current, [intent, when]) => applyIntent("milk", current, intent, when).row,
    row,
  );
}

describe("une ligne par produit (D-164)", () => {
  it("à prendre, dans le panier, rangé : une seule ligne, la liste quittée", () => {
    const row = replay(undefined, [
      [{ kind: "list", why: why("told") }, at(0)],
      [{ kind: "take" }, at(1)],
      [{ kind: "stow", arrival: { why: why("shopping", at(2)) } }, at(2)],
    ]);
    expect(row?.list).toBeUndefined();
    expect(row?.home?.why.source).toBe("shopping");
    expect(row?.home?.since).toBe(at(2));
  });

  it("racheter garde la bulle chez toi et en met une sur la liste", () => {
    const row = replay({ catalogKey: "milk", home: home() }, [
      [{ kind: "list", why: why("rebuy", at(1)) }, at(1)],
    ]);
    expect(row?.home).toBeDefined();
    expect(row?.list?.state).toBe("buy");
  });

  it("mettre deux fois sur la liste ne change rien", () => {
    const once = replay(undefined, [[{ kind: "list", why: why("told") }, T0]]);
    const twice = replay(once, [[{ kind: "list", why: why("told") }, at(1)]]);
    expect(twice).toEqual(once);
  });

  it("dire « je l'ai » quitte la liste (D-069)", () => {
    const row = replay(undefined, [
      [{ kind: "list", why: why("told") }, at(0)],
      [{ kind: "have", arrival: { why: why("told", at(1)) } }, at(1)],
    ]);
    expect(row?.list).toBeUndefined();
    expect(row?.home?.why.source).toBe("told");
  });

  it("une ligne vide s'efface", () => {
    const row = replay(undefined, [
      [{ kind: "list", why: why("told") }, at(0)],
      [{ kind: "unlist" }, at(1)],
    ]);
    expect(row).toBeUndefined();
  });

  it("enlever de la liste ne laisse pas de trace (D-169)", () => {
    const listed: Row = {
      catalogKey: "milk",
      list: { state: "buy", why: why("told"), updatedAt: T0 },
    };
    expect(applyIntent("milk", listed, { kind: "unlist" }, at(1)).trace).toBe(
      undefined,
    );
  });
});

describe("un deuxième paquet se fond (D-165)", () => {
  it("date la plus proche, entrée du premier, bulle pleine, dernier pourquoi", () => {
    const merged = arrive(
      home({ quantity: 0.3, expiresAt: at(5), since: at(-3) }),
      { why: why("shopping", at(1)), expiresAt: at(10) },
      at(1),
    );
    expect(merged.expiresAt).toBe(at(5));
    expect(merged.since).toBe(at(-3));
    expect(merged.quantity).toBe(1);
    expect(merged.why.at).toBe(at(1));
  });

  it("une date dite garde la priorité tant qu'elle est la plus proche", () => {
    const told = home({ expiresAt: at(3), expiryTold: true });
    expect(
      arrive(told, { why: why("shopping"), expiresAt: at(9) }, at(1)),
    ).toMatchObject({ expiresAt: at(3), expiryTold: true });
    const passed = arrive(
      home({ expiresAt: at(9), expiryTold: true }),
      { why: why("shopping"), expiresAt: at(4) },
      at(1),
    );
    expect(passed.expiresAt).toBe(at(4));
    expect(passed.expiryTold).toBeUndefined();
  });

  it("les portions d'un même reste s'additionnent", () => {
    const merged = arrive(
      home({ portions: 2, leftoverKind: "dish" }),
      { why: why("cooked", at(1)), portions: 3, leftoverKind: "dish" },
      at(1),
    );
    expect(merged.portions).toBe(5);
    expect(merged.leftoverKind).toBe("dish");
  });

  it("un paquet neuf ne ferme pas la ligne (D-179)", () => {
    const merged = arrive(
      home({ openedAt: at(-1) }),
      { why: why("shopping") },
      at(1),
    );
    expect(merged.openedAt).toBe(at(-1));
  });

  it("ranger à côté d'une bulle chez toi : une seule bulle, la liste quittée", () => {
    const row = replay(
      {
        catalogKey: "milk",
        home: home({ expiresAt: at(4) }),
        list: { state: "taken", why: why("rebuy"), updatedAt: T0 },
      },
      [
        [
          {
            kind: "stow",
            arrival: { why: why("shopping", at(1)), expiresAt: at(11) },
          },
          at(1),
        ],
      ],
    );
    expect(row?.list).toBeUndefined();
    expect(row?.home?.expiresAt).toBe(at(4));
  });
});

describe("sortir de chez toi (D-168, D-169)", () => {
  it("fini : la ligne sort avec une trace", () => {
    const applied = applyIntent(
      "milk",
      { catalogKey: "milk", home: home({ quantity: 0.4, openedAt: at(-1) }) },
      { kind: "end", ending: "finished" },
      at(2),
    );
    expect(applied.row).toBeUndefined();
    expect(applied.trace).toEqual({
      catalogKey: "milk",
      since: T0,
      endedAt: at(2),
      ending: "finished",
      why: why("shopping"),
      quantity: 0.4,
      openedAt: at(-1),
    });
  });

  it("une réserve finie repart vers la liste (D-028)", () => {
    const applied = applyIntent(
      "milk",
      { catalogKey: "milk", home: home() },
      { kind: "end", ending: "finished", relist: why("finished", at(2)) },
      at(2),
    );
    expect(applied.row?.home).toBeUndefined();
    expect(applied.row?.list).toEqual({
      state: "buy",
      why: why("finished", at(2)),
      updatedAt: at(2),
    });
    expect(applied.trace?.ending).toBe("finished");
  });

  it("une réserve déjà sur la liste y reste telle quelle", () => {
    const list = { state: "taken" as const, why: why("rebuy"), updatedAt: T0 };
    const applied = applyIntent(
      "milk",
      { catalogKey: "milk", home: home(), list },
      { kind: "end", ending: "finished", relist: why("finished", at(2)) },
      at(2),
    );
    expect(applied.row?.list).toEqual(list);
  });

  it("la dernière portion mangée finit le reste", () => {
    const applied = applyIntent(
      "milk",
      { catalogKey: "milk", home: home({ portions: 1 }) },
      { kind: "setPortions", portions: 0 },
      at(1),
    );
    expect(applied.row).toBeUndefined();
    expect(applied.trace?.ending).toBe("finished");
  });

  it("finir deux fois n'écrit qu'une trace", () => {
    const first = applyIntent(
      "milk",
      { catalogKey: "milk", home: home() },
      { kind: "end", ending: "thrown" },
      at(1),
    );
    const second = applyIntent(
      "milk",
      first.row,
      { kind: "end", ending: "thrown" },
      at(1),
    );
    expect(second.trace).toBeUndefined();
  });
});

describe("l'ombre remet la ligne entière (D-168)", () => {
  it("une réserve vidée puis restaurée n'est plus sur la liste", () => {
    const before: Row = { catalogKey: "milk", home: home() };
    const ended = applyIntent(
      "milk",
      before,
      { kind: "end", ending: "finished", relist: why("finished", at(1)) },
      at(1),
    );
    const restored = applyIntent(
      "milk",
      ended.row,
      { kind: "restore", home: before.home, endedAt: at(1) },
      at(1),
    );
    expect(restored.row).toEqual(before);
    expect(restored.untrace).toBe(at(1));
  });

  it("un achat fusionné puis restauré retrouve sa liste et son ancien home", () => {
    const before: Row = {
      catalogKey: "milk",
      home: home({ quantity: 0.2, expiresAt: at(3) }),
      list: { state: "taken", why: why("rebuy"), updatedAt: T0 },
    };
    const stowed = applyIntent(
      "milk",
      before,
      {
        kind: "stow",
        arrival: { why: why("shopping", at(1)), expiresAt: at(9) },
      },
      at(1),
    );
    const restored = applyIntent(
      "milk",
      stowed.row,
      { kind: "restore", home: before.home, list: before.list },
      at(1),
    );
    expect(restored.row).toEqual(before);
    expect(restored.untrace).toBeUndefined();
  });
});

describe("la dernière écriture gagne, partie par partie (D-036, D-164)", () => {
  it("une coche rejouée tard reste valable après une sortie de chez toi", () => {
    const row: Row = {
      catalogKey: "milk",
      list: { state: "buy", why: why("rebuy"), updatedAt: at(0) },
    };
    const applied = applyIntent("milk", row, { kind: "take" }, at(1), {
      lastEndedAt: at(3),
    });
    expect(applied.row?.list?.state).toBe("taken");
  });

  it("une écriture de chez toi plus ancienne que la dernière sortie est ignorée", () => {
    const applied = applyIntent(
      "milk",
      undefined,
      { kind: "have", arrival: { why: why("told", at(1)) } },
      at(1),
      { lastEndedAt: at(2) },
    );
    expect(applied.row).toBeUndefined();
  });

  it("une écriture plus ancienne que sa partie est ignorée", () => {
    const row: Row = { catalogKey: "milk", home: home({ updatedAt: at(2) }) };
    expect(
      applyIntent("milk", row, { kind: "setLevel", quantity: 0.2 }, at(1)).row,
    ).toEqual(row);
  });

  it("ranger ce qui n'est plus sur la liste ne fait rien", () => {
    const row: Row = { catalogKey: "milk", home: home() };
    expect(
      applyIntent(
        "milk",
        row,
        { kind: "stow", arrival: { why: why("shopping") } },
        at(1),
      ).row,
    ).toEqual(row);
  });
});

describe("ouvert ou fermé (D-179)", () => {
  const milk = { openedShelfLifeDays: 10, openedPlace: "fridge" };

  it("l'échéance est la plus proche de la date fermée et de l'ouverture", () => {
    expect(expiryOf(home({ expiresAt: at(90), openedAt: at(1) }), milk)).toBe(
      at(11),
    );
    expect(expiryOf(home({ expiresAt: at(5), openedAt: at(1) }), milk)).toBe(
      at(5),
    );
  });

  it("une date dite prime sur l'ouverture", () => {
    expect(
      expiryOf(
        home({ expiresAt: at(30), expiryTold: true, openedAt: at(1) }),
        milk,
      ),
    ).toBe(at(30));
  });

  it("sans durée ouvert, ouvrir ne change rien", () => {
    expect(expiryOf(home({ expiresAt: at(90), openedAt: at(1) }), {})).toBe(
      at(90),
    );
  });

  it("baisser le niveau sans finir ouvre le produit", () => {
    const applied = applyIntent(
      "milk",
      { catalogKey: "milk", home: home() },
      { kind: "setLevel", quantity: 0.6 },
      at(1),
      { product: milk },
    );
    expect(applied.row?.home?.openedAt).toBe(at(1));
    expect(isOpened(applied.row!.home!, milk)).toBe(true);
  });

  it("une ligne déjà ouverte garde sa date d'ouverture", () => {
    const applied = applyIntent(
      "milk",
      { catalogKey: "milk", home: home({ openedAt: at(-2), quantity: 0.6 }) },
      { kind: "setLevel", quantity: 0.3 },
      at(1),
      { product: milk },
    );
    expect(applied.row?.home?.openedAt).toBe(at(-2));
  });

  it("un produit sans durée ouvert ne s'ouvre pas en baissant", () => {
    const applied = applyIntent(
      "pasta",
      { catalogKey: "pasta", home: home() },
      { kind: "setLevel", quantity: 0.5 },
      at(1),
      { product: {} },
    );
    expect(applied.row?.home?.openedAt).toBeUndefined();
  });

  it("un reste n'a pas d'ouverture", () => {
    const leftover: Row = {
      catalogKey: "curry",
      home: home({ portions: 3, leftoverKind: "dish" }),
    };
    expect(
      applyIntent("curry", leftover, { kind: "open", openedAt: at(1) }, at(1))
        .row,
    ).toEqual(leftover);
  });
});
