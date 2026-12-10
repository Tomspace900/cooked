import {
  FRAME,
  FRESHNESS,
  MOTION,
  PHYSICS,
  SHELF_LIFE_DAYS,
} from "@/design/tokens";
import { DEMO_ITEMS } from "@/features/fridge/data/demoItems";
import {
  createField,
  type Field,
  type FieldItem,
  goToPage,
  groupOf,
  hitBubble,
  holdBubble,
  isSettled,
  pageOf,
  radiusOf,
  recatBubble,
  releaseBubble,
  reviveGhost,
  showProduct,
  stepField,
  tapBubble,
  throwBubble,
  voidDrag,
} from "../field";

const FRAME_MS = PHYSICS.frameMs;
/** Au-delà de ce déplacement (px du cadre), une bulle a changé de place dans son tas. */
const SETTLE_PX = 8;

function run(field: Field, frames: number, dtMs = FRAME_MS): number {
  let energy = 0;
  for (let i = 0; i < frames; i++) energy = stepField(field, dtMs);
  return energy;
}

function snapshot(field: Field): number[] {
  return field.bubbles.flatMap((b) => [b.x, b.y, b.fill]);
}

const chicken: FieldItem = {
  key: "chicken",
  place: "fridge",
  staple: false,
  aisle: "meat",
  state: "have",
  color: "#F2B8A0",
  quantity: 1,
  daysLeft: 1,
  isReserve: false,
};
const onions: FieldItem = {
  key: "onions",
  place: "basket",
  staple: false,
  aisle: "produce",
  state: "buy",
  color: "#E9C27A",
  quantity: 0,
  daysLeft: 0,
  isReserve: false,
};
const laundry: FieldItem = {
  key: "laundry",
  place: "household",
  staple: false,
  aisle: "household",
  state: "buy",
  color: "#8EC1F2",
  quantity: 0,
  daysLeft: 0,
  isReserve: false,
};

const rice: FieldItem = {
  key: "rice",
  place: "cupboard",
  staple: false,
  aisle: "grocery",
  state: "have",
  color: "#EFE6D2",
  quantity: 0.4,
  daysLeft: 300,
  isReserve: true,
};

/** Bas du champ, au centre de la page : la zone de l'agent. */
function agentPoint(field: Field): { x: number; y: number } {
  return {
    x: FRAME.width / 2 + field.page * FRAME.width,
    y: field.height - 40,
  };
}

/** Glisse la bulle jusqu'à l'agent et la lâche là, puis laisse l'agent l'aspirer. */
function dropOnAgent(field: Field, index: number): void {
  const b = field.bubbles[index]!;
  const origin = { x: b.x, y: b.y };
  const at = agentPoint(field);
  b.dragged = true;
  b.x = at.x;
  b.y = at.y;
  releaseBubble(field, index, 0, 0, origin.x, origin.y);
  run(field, 60);
}

/** Lance la bulle depuis le milieu de l'écran vers l'agent (vers le bas, px/ms). */
function flickToAgent(field: Field, index: number): void {
  const b = field.bubbles[index]!;
  const origin = { x: b.x, y: b.y };
  b.dragged = true;
  b.x = agentPoint(field).x + 20;
  b.y = 420;
  releaseBubble(field, index, -0.1, 1.4, origin.x, origin.y);
  run(field, 60);
}

describe("stepField", () => {
  it("is deterministic: the same field stepped the same way ends in the same state", () => {
    const a = createField(DEMO_ITEMS);
    const b = createField(DEMO_ITEMS);
    run(a, 300);
    run(b, 300);
    expect(snapshot(a)).toEqual(snapshot(b));
  });

  it("settles the 40 demo bubbles within 20 seconds", () => {
    const field = createField(DEMO_ITEMS);
    const energy = run(field, 60 * 20);
    expect(isSettled(field, energy)).toBe(true);
  });

  it("keeps 22 px between heaps of different places or aisles once settled", () => {
    const field = createField(DEMO_ITEMS);
    field.calm = true;
    run(field, 60 * 20);
    const live = field.bubbles.filter((b) => !b.dead);
    const overlaps = live.flatMap((a, i) =>
      live
        .slice(i + 1)
        .filter(
          (c) =>
            pageOf(c.state) === pageOf(a.state) && groupOf(c) !== groupOf(a),
        )
        .filter(
          (c) =>
            Math.hypot(c.x - a.x, c.y - a.y) <
            a.r + c.r + PHYSICS.collideOtherAisle.gap - 2,
        ),
    );
    expect(overlaps).toEqual([]);
  });

  it("moves the same distance at 120 Hz as at 60 Hz", () => {
    const at60 = createField([chicken, onions]);
    const at120 = createField([chicken, onions]);
    run(at60, 60);
    run(at120, 120, FRAME_MS / 2);
    const drift = at60.bubbles.map((b, i) =>
      Math.hypot(b.x - at120.bubbles[i]!.x, b.y - at120.bubbles[i]!.y),
    );
    expect(Math.max(...drift)).toBeLessThan(3);
  });
});

describe("store gestures", () => {
  it("fills a bubble with liquid when it is taken", () => {
    const field = createField([onions], 1);
    tapBubble(field, 0);
    run(field, 120);
    expect(field.bubbles[0]!.fill).toBeGreaterThan(0.99);
  });

  it("puts nothing away when going back to the fridge in the middle of the store (D-027)", () => {
    const field = createField([onions, laundry], 1);
    tapBubble(field, 0);
    tapBubble(field, 1);
    goToPage(field, 0);
    run(field, 60);
    expect(field.bubbles.map((b) => [b.state, b.dead])).toEqual([
      ["taken", false],
      ["taken", false],
    ]);
  });

  it("moves at most two bubbles of a heap when one in the middle is taken or put back (D-101)", () => {
    const heap: FieldItem[] = Array.from({ length: 12 }, (_, i) => ({
      ...onions,
      key: `item-${i}`,
    }));
    const field = createField(heap, 1);
    field.calm = true;
    run(field, 1200);
    const moved = (): number => {
      const before = field.bubbles.map((b) => [b.x, b.y] as const);
      run(field, 300);
      return field.bubbles.filter(
        (b, i) =>
          Math.hypot(b.x - before[i]![0], b.y - before[i]![1]) > SETTLE_PX,
      ).length;
    };
    tapBubble(field, 5);
    expect(moved()).toBeLessThanOrEqual(2);
    tapBubble(field, 5);
    expect(moved()).toBeLessThanOrEqual(2);
  });
});

describe("bringing a bubble to you, towards the agent (D-026 to D-029)", () => {
  it("puts a store bubble away in the fridge with its aisle's shelf life, from the list or from the cart", () => {
    const field = createField(
      [onions, { ...onions, key: "eggs", aisle: "dairy" }],
      1,
    );
    run(field, 120);
    tapBubble(field, 1);
    dropOnAgent(field, 0);
    flickToAgent(field, 1);
    expect(
      field.bubbles.map((b) => [b.state, b.daysLeft, b.quantity, b.dead]),
    ).toEqual([
      ["have", SHELF_LIFE_DAYS.produce, 1, false],
      ["have", SHELF_LIFE_DAYS.dairy, 1, false],
    ]);
  });

  it("puts a bought item away with its product's own shelf life (D-089)", () => {
    const field = createField([{ ...onions, shelfDays: 30 }], 1);
    run(field, 120);
    dropOnAgent(field, 0);
    expect(field.bubbles[0]!.daysLeft).toBe(30);
  });

  it("puts a bought household item away at home, without a date (D-069)", () => {
    const field = createField([laundry], 1);
    run(field, 120);
    dropOnAgent(field, 0);
    const b = field.bubbles[0]!;
    expect([b.dead, b.state, b.daysLeft]).toEqual([
      false,
      "have",
      FRESHNESS.noDateDays,
    ]);
  });

  it("finishes a fresh fridge bubble, dropped or thrown towards the agent", () => {
    const field = createField([chicken, { ...chicken, key: "zucchini" }]);
    run(field, 120);
    dropOnAgent(field, 0);
    flickToAgent(field, 1);
    expect(field.bubbles.map((b) => b.dead)).toEqual([true, true]);
  });

  it("sends a finished reserve back to the store list as an empty glass (D-028)", () => {
    const field = createField([rice, { ...rice, key: "soy" }]);
    run(field, 120);
    dropOnAgent(field, 0);
    const b = field.bubbles[1]!;
    throwBubble(field, 1, 1.5, -0.2, b.x, b.y);
    run(field, 90);
    expect(field.bubbles.map((c) => [c.state, c.quantity, c.dead])).toEqual([
      ["buy", 0, false],
      ["buy", 0, false],
    ]);
  });

  it("does not list a finished reserve twice, even under another bubble key of the same product", () => {
    const field = createField([
      rice,
      {
        ...rice,
        key: "riceBag",
        catalogKey: "rice",
        state: "buy",
        quantity: 0,
      },
    ]);
    run(field, 120);
    dropOnAgent(field, 0);
    expect(field.bubbles.map((b) => [b.dead, b.state])).toEqual([
      [true, "have"],
      [false, "buy"],
    ]);
  });

  it("does not list a finished reserve twice", () => {
    const field = createField([rice, { ...rice, state: "buy", quantity: 0 }]);
    run(field, 120);
    dropOnAgent(field, 0);
    const listed = field.bubbles.filter((b) => !b.dead && b.state === "buy");
    expect([field.bubbles[0]!.dead, listed.length]).toEqual([true, 1]);
  });

  it("does not take a downward throw that misses the agent", () => {
    const field = createField([chicken]);
    run(field, 120);
    const b = field.bubbles[0]!;
    b.x = 30;
    b.y = 300;
    expect(releaseBubble(field, 0, -0.5, 1.2, 30, 300)).toBe("none");
  });

  it("keeps a fast throw a throw even when it ends over another heap", () => {
    const field = createField(
      [onions, { ...onions, key: "milk", aisle: "dairy" }],
      1,
    );
    run(field, 120);
    const dairy = field.pools.find((p) => p.page === 1 && p.group === "dairy")!;
    const b = field.bubbles[0]!;
    const origin = { x: b.x, y: b.y };
    b.x = dairy.x;
    b.y = dairy.y;
    expect([
      releaseBubble(field, 0, 1.5, -0.2, origin.x, origin.y),
      field.bubbles[0]!.aisle,
    ]).toEqual(["thrown", "produce"]);
  });

  it("keeps the side throw: removed from the store list", () => {
    const field = createField([onions], 1);
    run(field, 120);
    const b = field.bubbles[0]!;
    expect(releaseBubble(field, 0, 1.5, 0.3, b.x, b.y)).toBe("thrown");
    run(field, 90);
    expect([field.bubbles[0]!.dead, field.bubbles[0]!.state]).toEqual([
      true,
      "buy",
    ]);
  });
});

describe("the agent as matter", () => {
  it("swells under a held bubble, bounces when it receives it, then settles", () => {
    const field = createField([chicken]);
    run(field, 120);
    field.agent.hover = true;
    run(field, 30);
    const swollen = field.agent.swell;
    field.agent.hover = false;
    const b = field.bubbles[0]!;
    const at = agentPoint(field);
    b.x = at.x;
    b.y = at.y;
    releaseBubble(field, 0, 0, 0, at.x, at.y - 300);
    const swings: number[] = [];
    for (let i = 0; i < 120; i++) {
      stepField(field, FRAME_MS);
      swings.push(field.agent.swell);
    }
    const energy = run(field, 600);
    expect([
      swollen > 0.2,
      Math.max(...swings) > swollen,
      Math.min(...swings) < 0,
      isSettled(field, energy),
    ]).toEqual([true, true, true, true]);
  });
});

describe("the ghost (5 s to undo)", () => {
  it("puts a bought bubble back on the list as it was", () => {
    const field = createField([onions], 1);
    run(field, 120);
    tapBubble(field, 0);
    dropOnAgent(field, 0);
    reviveGhost(field);
    run(field, 60);
    expect([field.bubbles[0]!.state, pageOf(field.bubbles[0]!.state)]).toEqual([
      "taken",
      1,
    ]);
  });

  it("puts a finished reserve back in the fridge with its level", () => {
    const field = createField([rice]);
    run(field, 120);
    dropOnAgent(field, 0);
    reviveGhost(field);
    expect([field.bubbles[0]!.state, field.bubbles[0]!.quantity]).toEqual([
      "have",
      0.4,
    ]);
  });

  it("fades after 5 seconds, and then nothing comes back", () => {
    const field = createField([chicken]);
    run(field, 120);
    dropOnAgent(field, 0);
    run(field, Math.ceil(MOTION.dur.ghost / FRAME_MS) + 1);
    reviveGhost(field);
    expect([field.ghost, field.bubbles[0]!.dead]).toEqual([null, true]);
  });
});

describe("drags that start in the void", () => {
  it("turns pages from side to side and goes back downwards", () => {
    expect([voidDrag(-80, 5), voidDrag(4, 90), voidDrag(3, 4)]).toEqual([
      "pager",
      "pull",
      null,
    ]);
  });
});

describe("fridge gestures", () => {
  it("sends an empty glass bubble to the store when a fridge bubble is held", () => {
    const field = createField([chicken]);
    holdBubble(field, 0);
    expect(field.bubbles.map((b) => b.state)).toEqual(["have", "buy"]);
  });

  it("does not list the same product twice", () => {
    const field = createField([chicken]);
    holdBubble(field, 0);
    holdBubble(field, 0);
    expect(field.bubbles).toHaveLength(2);
  });

  it("never throws a bubble downwards sideways (towards the agent means to you)", () => {
    const field = createField([chicken]);
    expect(throwBubble(field, 0, 0.1, 1.2, 0, 0)).toBe(false);
  });

  it("leaves a ghost when a thrown bubble leaves the screen, and the ghost brings it back", () => {
    const field = createField([chicken]);
    run(field, 120);
    const { x, y } = field.bubbles[0]!;
    throwBubble(field, 0, 1.5, -0.2, x, y);
    run(field, 90);
    const thrownAway = field.bubbles[0]!.dead && field.ghost !== null;
    reviveGhost(field);
    expect([thrownAway, field.bubbles[0]!.dead, field.bubbles[0]!.x]).toEqual([
      true,
      false,
      x,
    ]);
  });

  it("keeps a bubble in its place at home when dropped on another heap (D-069)", () => {
    const field = createField([chicken, rice]);
    run(field, 120);
    const cupboard = field.pools.find(
      (p) => p.page === 0 && p.group === "cupboard",
    )!;
    expect([
      recatBubble(field, 0, cupboard.x, cupboard.y),
      field.bubbles[0]!.aisle,
      field.bubbles[0]!.place,
    ]).toEqual([false, "meat", "fridge"]);
  });

  it("moves a store bubble to another aisle when dropped on its heap", () => {
    const field = createField(
      [onions, { ...onions, key: "milk", aisle: "dairy" }],
      1,
    );
    run(field, 120);
    const dairy = field.pools.find((p) => p.page === 1 && p.group === "dairy")!;
    recatBubble(field, 0, dairy.x, dairy.y);
    expect(field.bubbles[0]!.aisle).toBe("dairy");
  });
});

describe("at home, by place (D-069)", () => {
  it("gathers bubbles by place at home and by aisle at the store", () => {
    const field = createField([
      chicken,
      { ...rice, key: "pasta", aisle: "grocery", place: "cupboard" },
      { ...rice, key: "soy", place: "spices" },
      { ...onions, state: "have", quantity: 1, daysLeft: 6 },
      onions,
    ]);
    run(field, 60);
    expect(
      field.bubbles.map((b) => {
        const pool = field.pools.find(
          (p) => p.page === pageOf(b.state) && p.group === groupOf(b),
        )!;
        return [pool.page, pool.group];
      }),
    ).toEqual([
      [0, "fridge"],
      [0, "cupboard"],
      [0, "spices"],
      [0, "basket"],
      [1, "produce"],
    ]);
  });

  it("draws a staple as a small bubble at home, a full-size glass at the store", () => {
    const salt: FieldItem = { ...rice, key: "salt", staple: true };
    expect([
      radiusOf(salt),
      radiusOf({ ...salt, state: "buy" }),
      radiusOf(rice),
    ]).toEqual([
      PHYSICS.bubble.staple,
      PHYSICS.bubble.glass,
      PHYSICS.bubble.glass,
    ]);
  });

  it("brings a listed bubble home from the agent, or breathes a new one out", () => {
    const field = createField([onions, chicken]);
    run(field, 60);
    const home = {
      ...onions,
      state: "have" as const,
      quantity: 1,
      daysLeft: 6,
    };
    showProduct(field, ["onions"], home, null, "");
    showProduct(field, ["lemons"], { ...home, key: "lemons" }, null, "");
    run(field, 60 * 5);
    expect([
      field.bubbles[0]!.state,
      field.bubbles[0]!.x < FRAME.width,
      field.bubbles[2]!.key,
      field.bubbles[2]!.state,
    ]).toEqual(["have", true, "lemons", "have"]);
  });
});

describe("a line shown on the matter (D-080, D-082, D-164)", () => {
  const gone = (field: Field) =>
    field.bubbles.map((b) => [b.key, b.state, b.daysLeft, b.pop > 0 || b.dead]);

  it("moves, changes, dissolves or breathes out bubbles", () => {
    const field = createField([onions, chicken, { ...chicken, key: "steak" }]);
    run(field, 60);
    showProduct(
      field,
      ["onions"],
      { ...onions, state: "have", quantity: 1, daysLeft: 6 },
      null,
      "",
    );
    showProduct(field, ["chicken"], { ...chicken, daysLeft: 9 }, null, "");
    showProduct(field, ["steak"], null, null, "");
    showProduct(field, ["milk"], null, { ...onions, key: "milk" }, "");
    run(field, 60 * 5);
    expect(gone(field)).toEqual([
      ["onions", "have", 6, false],
      ["chicken", "have", 9, false],
      ["steak", "have", 1, true],
      ["milk", "buy", 0, false],
    ]);
  });

  it("melts a second pack into the bubble kept, and gives the list its own bubble back", () => {
    const pack = { ...chicken, key: "chicken:list", catalogKey: "chicken" };
    const field = createField([
      { ...chicken, key: "chicken:home", catalogKey: "chicken" },
      { ...pack, state: "have" },
    ]);
    run(field, 60);
    const home = {
      ...chicken,
      key: "chicken:home",
      catalogKey: "chicken",
      daysLeft: 3,
    };
    showProduct(field, ["chicken"], home, null, "chicken:list");
    showProduct(
      field,
      ["chicken"],
      home,
      { ...pack, state: "buy", quantity: 0 },
      "",
    );
    run(field, 60 * 5);
    expect(gone(field)).toEqual([
      ["chicken:home", "have", 1, true],
      ["chicken:list", "have", 3, false],
      ["chicken:list", "buy", 1, false],
    ]);
  });
});

describe("hitBubble", () => {
  it("finds a bubble under the finger only on the current page", () => {
    const field = createField([chicken, onions]);
    run(field, 120);
    const fridgeBubble = field.bubbles[0]!;
    const storeBubble = field.bubbles[1]!;
    expect([
      hitBubble(field, fridgeBubble.x, fridgeBubble.y, 24),
      hitBubble(field, storeBubble.x, storeBubble.y, 24),
    ]).toEqual([0, -1]);
  });

  it("places the store page one frame width to the right", () => {
    const field = createField([onions], 1);
    run(field, 120);
    expect(field.bubbles[0]!.x).toBeGreaterThan(FRAME.width);
  });
});

describe("phone jolt (D-024)", () => {
  it("pushes the bubbles against the phone's movement, then lets them settle back", () => {
    const field = createField(DEMO_ITEMS);
    run(field, 60 * 15);
    const before = field.bubbles.map((b) => b.x);
    field.jolt = { x: -0.5, y: 0 };
    run(field, 12);
    const pushedLeft = field.bubbles.filter(
      (b, i) => !b.dead && b.x < before[i]! - 2,
    ).length;
    field.jolt = { x: 0, y: 0 };
    const energy = run(field, 60 * 15);
    expect([pushedLeft > 15, isSettled(field, energy)]).toEqual([true, true]);
  });

  it("makes bubbles collide and quiver when the phone is shaken, not when it is carried around", () => {
    const quivering = (amplitude: number, shake: boolean) => {
      const field = createField(DEMO_ITEMS);
      run(field, 60 * 15);
      let most = 0;
      for (let k = 0; k < 10; k++) {
        field.jolt = shake
          ? { x: k % 2 ? amplitude : -amplitude, y: 0.3 }
          : {
              x: Math.sin(k * 0.9) * amplitude,
              y: Math.cos(k * 1.3) * amplitude,
            };
        for (let i = 0; i < 6; i++) {
          stepField(field, FRAME_MS);
          most = Math.max(
            most,
            field.bubbles.filter((b) => b.jiggle > 0.2).length,
          );
        }
      }
      return most;
    };
    expect([quivering(0.2, false), quivering(1.2, true) > 5]).toEqual([
      0,
      true,
    ]);
  });
});
