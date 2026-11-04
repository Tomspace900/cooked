import { FRAME, PHYSICS } from "@/design/tokens";
import { BENCH_ITEMS } from "@/features/bench/data/benchItems";
import {
  createField,
  type Field,
  type FieldItem,
  goToPage,
  hitBubble,
  holdBubble,
  isSettled,
  pageOf,
  recatBubble,
  reviveGhost,
  stepField,
  tapBubble,
  throwBubble,
} from "../field";

const FRAME_MS = PHYSICS.frameMs;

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
  aisle: "meat",
  state: "have",
  color: "#F2B8A0",
  quantity: 1,
  daysLeft: 1,
  isReserve: false,
};
const onions: FieldItem = {
  key: "onions",
  aisle: "produce",
  state: "buy",
  color: "#E9C27A",
  quantity: 0,
  daysLeft: 0,
  isReserve: false,
};
const laundry: FieldItem = {
  key: "laundry",
  aisle: "household",
  state: "buy",
  color: "#8EC1F2",
  quantity: 0,
  daysLeft: 0,
  isReserve: false,
};

describe("stepField", () => {
  it("is deterministic: the same field stepped the same way ends in the same state", () => {
    const a = createField(BENCH_ITEMS);
    const b = createField(BENCH_ITEMS);
    run(a, 300);
    run(b, 300);
    expect(snapshot(a)).toEqual(snapshot(b));
  });

  it("settles the 40 bench bubbles within 20 seconds", () => {
    const field = createField(BENCH_ITEMS);
    const energy = run(field, 60 * 20);
    expect(isSettled(field, energy)).toBe(true);
  });

  it("keeps 22 px between heaps of different aisles once settled", () => {
    const field = createField(BENCH_ITEMS);
    field.calm = true;
    run(field, 60 * 20);
    const live = field.bubbles.filter((b) => !b.dead);
    const overlaps = live.flatMap((a, i) =>
      live
        .slice(i + 1)
        .filter(
          (c) => pageOf(c.state) === pageOf(a.state) && c.aisle !== a.aisle,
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

  it("puts the taken food away in the fridge and lets household items vanish when back on the fridge page", () => {
    const field = createField([onions, laundry], 1);
    tapBubble(field, 0);
    tapBubble(field, 1);
    goToPage(field, 0);
    run(field, 60);
    expect([field.bubbles[0]!.state, field.bubbles[1]!.dead]).toEqual([
      "have",
      true,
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

  it("never throws a bubble downwards (reserved for going back)", () => {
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

  it("moves a bubble to another aisle when dropped on its heap", () => {
    const field = createField([
      chicken,
      { ...chicken, key: "zucchini", aisle: "produce" },
    ]);
    run(field, 120);
    const produce = field.pools.find(
      (p) => p.page === 0 && p.aisle === "produce",
    )!;
    recatBubble(field, 0, produce.x, produce.y);
    expect(field.bubbles[0]!.aisle).toBe("produce");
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
    const field = createField(BENCH_ITEMS);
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
      const field = createField(BENCH_ITEMS);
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
