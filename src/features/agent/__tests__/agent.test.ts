import type { AskResult } from "@/data/agent";
import { MOTION } from "@/design/tokens";
import { type Locale, translate } from "@/i18n/translate";
import {
  AGENT_GESTURES,
  agentA11y,
  answerDropA11y,
  confirmDropA11y,
  undoDropA11y,
} from "../agentA11y";
import {
  type AgentNames,
  confirmDetail,
  confirmQuestion,
  errorLine,
  keptLine,
  resultLine,
} from "../agentMessages";
import { prefilter } from "../logic/prefilter";
import {
  answered,
  close,
  EMPTY_THREAD,
  forCall,
  isAlive,
  reopen,
  said,
} from "../logic/thread";

const LOCALES: Locale[] = ["fr", "en"];
const ctx = {
  confirming: false,
  undoable: false,
  options: null,
};
const kind = (text: string, over: Partial<typeof ctx> = {}) =>
  prefilter(text, { ...ctx, ...over }).kind;

describe("prefilter (D-084, D-093)", () => {
  it("sends everything to the agent, even a single word (Thomas, 2026-11-18)", () => {
    expect([
      kind("lait"),
      kind("chorizo"),
      kind("j'ai fini la crème"),
      kind("il me reste du riz ?"),
    ]).toEqual(["sentence", "sentence", "sentence", "sentence"]);
  });

  it("understands yes and no only while a confirmation waits", () => {
    expect([
      kind("oui"),
      kind("Oui !", { confirming: true }),
      kind("vas-y", { confirming: true }),
      kind("non", { confirming: true }),
      kind("keep it", { confirming: true }),
      kind("yes", { confirming: true }),
    ]).toEqual(["sentence", "yes", "yes", "no", "no", "yes"]);
  });

  it("understands « annule » only while the undo drop is there", () => {
    expect([
      kind("annule"),
      kind("annule", { undoable: true }),
      kind("laisse tomber", { undoable: true }),
      kind("undo", { undoable: true }),
    ]).toEqual(["sentence", "undo", "undo", "undo"]);
  });

  it("recognizes an offered answer", () => {
    const answer = prefilter("liquide", {
      ...ctx,
      options: ["Liquide", "Épaisse"],
    });
    expect(answer).toEqual({ kind: "answer", option: "Liquide" });
  });

  it("ignores an empty entry", () => {
    expect(kind("   ")).toBe("empty");
  });
});

describe("thread (D-080)", () => {
  const T0 = 1_000_000;
  const open = answered(said(EMPTY_THREAD, "crème"), "Laquelle ?", {
    text: "Laquelle ?",
    options: ["Liquide", "Épaisse"],
  });

  it("goes on when reopened within 10 s, starts over after", () => {
    const closed = close(open, T0);
    expect([
      reopen(closed, T0 + 9000).question?.text,
      reopen(closed, T0 + 11_000),
    ]).toEqual(["Laquelle ?", EMPTY_THREAD]);
  });

  it("travels with the next call only while alive", () => {
    const closed = close(open, T0);
    expect([
      forCall(closed, T0 + MOTION.dur.threadGrace)?.turns.length,
      forCall(closed, T0 + MOTION.dur.threadGrace + 1),
      isAlive(EMPTY_THREAD, T0),
    ]).toEqual([2, null, false]);
  });

  it("drops the pending question once answered", () => {
    expect(said(open, "liquide").question).toBeNull();
  });
});

const NAMES: AgentNames = {
  product: (key) =>
    ({ thickCream: "Crème", milk: "Lait", kiwi: "Kiwi" })[key] ?? key,
  recipe: (key) => ({ steakGreenBeans: "Steak haricots verts" })[key] ?? key,
};
const VARIANT_NAMES: AgentNames = {
  ...NAMES,
  recipe: (key) =>
    ({
      steakGreenBeans: "Steak haricots verts",
      tiramisu: "Tiramisu",
      tiramisuSpeculoos: "Tiramisu aux spéculoos",
      quiche: "Quiche",
    })[key] ?? key,
};
const NOW = new Date(2026, 10, 18, 12).getTime();
const ok = (over: Partial<Extract<AskResult, { ok: true }>>): AskResult => ({
  ok: true,
  actions: [],
  actionId: null,
  effects: [],
  pending: [],
  refused: [],
  items: [],
  ...over,
});

describe("band messages (D-080, D-092)", () => {
  it("says what changed, in French and in English", () => {
    const result = ok({
      effects: [
        { kind: "finished", product: "thickCream", emptied: false },
        { kind: "listed", product: "milk", already: false },
      ],
    });
    expect(
      LOCALES.map((locale) =>
        resultLine(locale, result, NAMES, () => "fridge", NOW),
      ),
    ).toEqual([
      { text: "Crème : fini. Lait : sur ta liste.", error: false },
      { text: "Crème: finished. Lait: on your list.", error: false },
    ]);
  });

  it("says a homemade dish is in the fridge, with its meals, by its own name (D-161)", () => {
    const result = (portions: number) =>
      ok({
        effects: [
          {
            kind: "leftover",
            product: "roastedPepperSauce",
            short: { fr: "Sauce poivrons", en: "Pepper sauce" },
            portions,
          },
        ],
      });
    expect(
      [2, 1].flatMap((portions) =>
        LOCALES.map(
          (locale) =>
            resultLine(locale, result(portions), NAMES, () => "fridge", NOW)
              .text,
        ),
      ),
    ).toEqual([
      "Sauce poivrons au frigo, pour 2 repas.",
      "Pepper sauce in the fridge, for 2 meals.",
      "Sauce poivrons au frigo, pour un repas.",
      "Pepper sauce in the fridge, for one meal.",
    ]);
  });

  it("says when two recipes become variants, or stop being ones (D-105)", () => {
    const result = ok({
      effects: [
        { kind: "linked", recipe: "tiramisu", variant: "tiramisuSpeculoos" },
        { kind: "unlinked", recipe: "quiche", variant: "steakGreenBeans" },
      ],
    });
    expect(
      LOCALES.map(
        (locale) =>
          resultLine(locale, result, VARIANT_NAMES, () => "fridge", NOW).text,
      ),
    ).toEqual([
      "Tiramisu aux spéculoos devient une variante de Tiramisu. Steak haricots verts n’est plus une variante de Quiche.",
      "Tiramisu aux spéculoos is now a variant of Tiramisu. Steak haricots verts is no longer a variant of Quiche.",
    ]);
  });

  it("asks before deleting, and says what the drop would do when held", () => {
    const result = ok({ pending: [{ kind: "product", key: "kiwi" }] });
    expect([
      resultLine("fr", result, NAMES, () => "fridge", NOW).text,
      confirmDetail("fr", { kind: "product", key: "kiwi" }, NAMES),
      confirmQuestion("en", { kind: "recipe", key: "steakGreenBeans" }, NAMES),
      keptLine("fr", { kind: "product", key: "kiwi" }, NAMES).text,
    ]).toEqual([
      "Je supprime « Kiwi » pour de bon ?",
      "« Kiwi » ne sert dans aucune recette.",
      "Shall I delete the recipe “Steak haricots verts”?",
      "Je garde « Kiwi ».",
    ]);
  });

  it("tells errors from normal answers: red only for what does not work", () => {
    const answer = ok({ actions: [{ type: "answer", text: "Oui, du riz." }] });
    const question = ok({
      actions: [{ type: "ask", question: "Laquelle ?", options: ["A", "B"] }],
    });
    expect([
      resultLine("fr", answer, NAMES, () => "fridge", NOW).error,
      resultLine("fr", question, NAMES, () => "fridge", NOW).error,
      resultLine(
        "fr",
        { ok: false, reason: "failed" },
        NAMES,
        () => "fridge",
        NOW,
      ).error,
      resultLine(
        "fr",
        { ok: false, reason: "budget" },
        NAMES,
        () => "fridge",
        NOW,
      ).text,
      errorLine("en", "offline", NOW).error,
    ]).toEqual([
      false,
      false,
      true,
      "On a atteint ton budget du mois. Je reviens le 1er décembre ; les produits seuls et tes gestes marchent toujours.",
      true,
    ]);
  });

  it("has every agent text in both languages, without an em dash", () => {
    const keys = [
      "agent.placeholder",
      "agent.error.offline",
      "agent.error.offlineDelete",
      "agent.error.failed",
      "agent.error.budget",
      "agent.say.undone",
      "agent.say.variantOf",
      "agent.say.linked",
      "agent.say.unlinked",
    ] as const;
    LOCALES.forEach((locale) => {
      keys.forEach((key) => {
        const text = translate(locale, key);
        expect([text.length > 0, text.includes("—")]).toEqual([true, false]);
      });
    });
  });
});

describe("agent accessibility (D-059)", () => {
  it("gives every gesture of the agent and its drops a named action, in both languages", () => {
    LOCALES.forEach((locale) => {
      const elements = {
        agent: agentA11y(locale),
        answerDrop: answerDropA11y(locale, "Liquide"),
        confirmDrop: confirmDropA11y(locale, "Je supprime « Kiwi » ?"),
        undoDrop: undoDropA11y(locale),
      };
      const missing = Object.entries(AGENT_GESTURES).flatMap(
        ([element, gestures]) =>
          Object.values(gestures).filter(
            (name) =>
              !elements[element as keyof typeof elements].actions.some(
                (a) => a.name === name && a.label.length > 0,
              ),
          ),
      );
      expect(missing).toEqual([]);
    });
  });
});
