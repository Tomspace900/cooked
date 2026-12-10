import {
  budgetOf,
  costEur,
  isCutOff,
  MONTHLY_BUDGET_EUR,
  monthOf,
  type Usage,
} from "../cost";
import {
  type CallModel,
  ModelError,
  type ModelResult,
  readInteraction,
} from "../gemini";
import { partsOf, systemOf } from "../prompt";
import { askWithRetry } from "../retry";
import { modelSchema, parseReply, replySchema } from "../schemas";

const NONE: Usage = {
  inputTokens: 0,
  cachedTokens: 0,
  audioTokens: 0,
  outputTokens: 0,
  thoughtTokens: 0,
};

describe("cost of a call (D-079)", () => {
  it("bills input, cached input, output and thinking at their own price", () => {
    expect([
      costEur({ ...NONE, inputTokens: 1_000_000 }),
      costEur({ ...NONE, inputTokens: 1_000_000, cachedTokens: 1_000_000 }),
      costEur({ ...NONE, outputTokens: 1_000_000 }),
      costEur({ ...NONE, thoughtTokens: 1_000_000 }),
    ]).toEqual([1.5, 0.075, 7.5, 7.5]);
  });

  it("prices a 10 s voice command at a fraction of a cent (32 audio tokens per second)", () => {
    const voice = {
      ...NONE,
      inputTokens: 3000 + 320,
      audioTokens: 320,
      outputTokens: 80,
      thoughtTokens: 200,
    };
    expect(costEur(voice)).toBeCloseTo(0.007, 3);
  });
});

describe("budget cutoff (D-079)", () => {
  it("cuts the agent off at the cap, not under it", () => {
    expect([
      isCutOff(9.99, MONTHLY_BUDGET_EUR),
      isCutOff(10, MONTHLY_BUDGET_EUR),
      isCutOff(12, MONTHLY_BUDGET_EUR),
    ]).toEqual([false, true, true]);
  });

  it("starts a new month at midnight in Paris", () => {
    // 30 novembre, 23 h 30 UTC = 1er décembre, 0 h 30 à Paris.
    expect([
      monthOf(Date.UTC(2026, 10, 30, 22, 30)),
      monthOf(Date.UTC(2026, 10, 30, 23, 30)),
      monthOf(Date.UTC(2027, 0, 1, 12)),
    ]).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  it("reads a lowered cap from the environment, else 10 €", () => {
    expect([
      budgetOf(undefined),
      budgetOf("0.01"),
      budgetOf("abc"),
      budgetOf("-1"),
    ]).toEqual([10, 0.01, 10, 10]);
  });
});

describe("model schema (D-078)", () => {
  it("speaks the JSON Schema subset Gemini accepts", () => {
    const text = JSON.stringify(modelSchema(replySchema));
    expect([
      text.includes('"oneOf"'),
      text.includes('"const"'),
      text.includes('"$schema"'),
      text.includes('"anyOf"'),
      text.includes('"enum":["finished"]'),
    ]).toEqual([false, false, false, true, true]);
  });
});

describe("parseReply", () => {
  it("accepts a good answer with several actions", () => {
    const reply = parseReply(
      replySchema,
      JSON.stringify({
        actions: [
          { type: "finished", product: "cream" },
          { type: "toBuy", product: "milk", newProduct: null },
        ],
      }),
    );
    expect(reply).toEqual({
      ok: true,
      value: {
        actions: [
          { type: "finished", product: "cream" },
          { type: "toBuy", product: "milk", newProduct: null },
        ],
      },
    });
  });

  it("refuses a truncated, empty or out-of-schema answer", () => {
    const results = [
      parseReply(replySchema, '{"actions":[{"type":"finished","prod'),
      parseReply(replySchema, null),
      parseReply(
        replySchema,
        JSON.stringify({ actions: [{ type: "explode", product: "x" }] }),
      ),
      parseReply(
        replySchema,
        JSON.stringify({ actions: [{ type: "toBuy", product: "milk" }] }),
      ),
    ];
    expect(results.map((r) => r.ok)).toEqual([false, false, false, false]);
  });
});

describe("Interactions API reply", () => {
  it("reads the model text and the tokens, audio included", () => {
    expect(
      readInteraction({
        status: "completed",
        steps: [
          { type: "thought", content: [] },
          {
            type: "model_output",
            content: [{ type: "text", text: '{"actions":[]}' }],
          },
        ],
        usage: {
          total_input_tokens: 900,
          total_cached_tokens: 600,
          total_output_tokens: 12,
          total_thought_tokens: 40,
          input_tokens_by_modality: [
            { modality: "text", tokens: 580 },
            { modality: "audio", tokens: 320 },
          ],
        },
      }),
    ).toEqual({
      text: '{"actions":[]}',
      complete: true,
      usage: {
        inputTokens: 900,
        cachedTokens: 600,
        audioTokens: 320,
        outputTokens: 12,
        thoughtTokens: 40,
      },
    });
  });
});

describe("one retry, and only one (D-078)", () => {
  const input = {
    system: "s",
    parts: [],
    schema: {},
    deadlineAt: Number.MAX_SAFE_INTEGER,
  };
  const answer = (text: string, complete = true): ModelResult => ({
    text,
    complete,
    usage: NONE,
    latencyMs: 1,
  });
  const scripted = (answers: ModelResult[]) => {
    const seen: number[] = [];
    const call: CallModel = async (request) => {
      seen.push(request.parts.length);
      const next = answers.shift();
      if (!next) throw new Error("no more answers");
      return next;
    };
    return { call, seen };
  };
  const good = JSON.stringify({ actions: [{ type: "shoppingDone" }] });

  it("does not retry a good answer", async () => {
    const { call, seen } = scripted([answer(good)]);
    const errors: (string | null)[] = [];
    const value = await askWithRetry(
      call,
      input,
      replySchema,
      () => [],
      async (a) => {
        errors.push(a.error);
      },
    );
    expect([value, seen, errors]).toEqual([
      { actions: [{ type: "shoppingDone" }] },
      [0],
      [null],
    ]);
  });

  it("retries once a truncated answer, sending the error back", async () => {
    const { call, seen } = scripted([
      answer('{"actions":[', false),
      answer(good),
    ]);
    const errors: (string | null)[] = [];
    const value = await askWithRetry(
      call,
      input,
      replySchema,
      () => [],
      async (a) => {
        errors.push(a.error);
      },
    );
    expect([
      value?.actions.length,
      seen,
      errors[0]?.startsWith("the answer was cut off"),
      errors[1],
    ]).toEqual([1, [0, 1], true, null]);
  });

  it("gives up after a second refusal, business rule included", async () => {
    const { call, seen } = scripted([answer(good), answer(good), answer(good)]);
    const value = await askWithRetry(
      call,
      input,
      replySchema,
      () => ["recipe has no step"],
      async () => {},
    );
    expect([value, seen]).toEqual([null, [0, 1]]);
  });

  it("does not retry when the sentence has no time left", async () => {
    const { call, seen } = scripted([answer("{"), answer(good)]);
    const value = await askWithRetry(
      call,
      { ...input, deadlineAt: Date.now() + 1000 },
      replySchema,
      () => [],
      async () => {},
    );
    expect([value, seen]).toEqual([null, [0]]);
  });

  it("lets a provider error through, after noting it", async () => {
    const call: CallModel = async () => {
      throw new ModelError("http 503");
    };
    const errors: (string | null)[] = [];
    await expect(
      askWithRetry(
        call,
        input,
        replySchema,
        () => [],
        async (a) => {
          errors.push(a.error);
        },
      ),
    ).rejects.toBeInstanceOf(ModelError);
    expect(errors).toEqual(["Error: http 503"]);
  });
});

describe("context of a call (D-078)", () => {
  it("puts the catalog in the stable part, and the sentence last", () => {
    const system = systemOf([
      {
        key: "cream",
        name: { fr: "Crème", en: "Cream" },
        keywords: { fr: ["crème fraîche"], en: [] },
        aisle: "dairy",
        place: "fridge",
      },
    ]);
    const parts = partsOf(
      {
        locale: "fr",
        today: "2026-11-18 (Wednesday)",
        screen: "dish",
        centerRecipe: "quicheLorraine",
        products: [],
        recipes: [
          {
            key: "quicheLorraine",
            title: "Quiche lorraine",
            oven: true,
            dessert: false,
            ingredients: ["pastry*", "eggs*"],
            variants: ["quicheVeggie"],
          },
        ],
        items: [
          {
            product: "cream",
            state: "have",
            expiresOn: "2026-11-20",
            opened: false,
            portions: null,
          },
        ],
        thread: {
          turns: [{ by: "you", text: "crème" }],
          question: { text: "Laquelle ?", options: ["Liquide", "Épaisse"] },
        },
      },
      { audio: "AAAA", mimeType: "audio/mp4" },
    );
    expect([
      system.includes("cream | Crème / Cream | (crème fraîche) | dairy"),
      parts.length,
      parts[0]?.type === "text" &&
        parts[0].text.includes("recipe at the center: quicheLorraine"),
      parts[0]?.type === "text" &&
        parts[0].text.includes("pending question: Laquelle ?"),
      parts[0]?.type === "text" &&
        parts[0].text.includes("eggs* | variants: quicheVeggie"),
      parts[1],
    ]).toEqual([
      true,
      2,
      true,
      true,
      true,
      { type: "audio", data: "AAAA", mime_type: "audio/mp4" },
    ]);
  });
});
