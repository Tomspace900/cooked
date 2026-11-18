import { useCallback, useEffect, useMemo } from "react";
import { Keyboard } from "react-native";
import {
  type AgentAction,
  type AskResult,
  type Pending,
  type Touched,
  useAgentServer,
  useOnline,
} from "@/data/agent";
import { newClientId } from "@/data/items";
import type { Product } from "@/data/products";
import { MOTION, type PlaceId } from "@/design/tokens";
import { haptic } from "@/engine/haptics";
import { recipeLine } from "@/features/dish/logic/recipeFacts";
import { type Locale, translate } from "@/i18n/translate";
import {
  type AgentNames,
  type BandLine,
  confirmDetail,
  deletedLine,
  errorLine,
  keptLine,
  resultLine,
  undoneLine,
} from "./agentMessages";
import {
  type AgentSession,
  freshUndo,
  getSession,
  update,
  useAgentSession,
} from "./agentSession";
import { prefilter } from "./logic/prefilter";
import {
  answered,
  close,
  EMPTY_THREAD,
  forCall,
  reopen,
  said,
} from "./logic/thread";

/** Ce qu'un écran prête à l'agent : où l'on est, et comment montrer ce qui change. */
export type AgentScreen = {
  locale: Locale;
  screen: "dish" | "home" | "store";
  centerRecipe: string | null;
  names: AgentNames;
  /** L'endroit d'un produit chez toi, pour dire où il est rangé. */
  home: (product: string) => PlaceId;
  /**
   * Un produit pris dans une goutte de suggestion, ajouté en local, sans l'agent, en ligne comme hors ligne :
   * l'écran l'ajoute là où l'on est, dit ce qu'il a fait, et rend de quoi l'annuler (goutte de retour, D-082).
   */
  addLocal: (product: Product) => (() => void) | null;
  /** Les items que l'agent a touchés : la matière montre ce qui a changé. */
  showItems: (touched: Touched[]) => void;
  /** Ce qu'on garde est-il à l'écran ? Le bandeau se tait alors (D-094). */
  visible: (pending: Pending) => boolean;
};

const said_ = (line: BandLine, now: number) => ({ ...line, at: now });

/**
 * L'agent d'un écran (D-080 à D-084, D-093, D-094) : ouvrir, écrire, envoyer, répondre, confirmer, garder,
 * annuler. La session vit au niveau du module (`agentSession`) ; ce hook la relie au serveur et à l'écran.
 */
export function useAgent(screen: AgentScreen) {
  const session = useAgentSession();
  const server = useAgentServer();
  const online = useOnline();
  const { locale, names } = screen;

  const say = useCallback((line: BandLine) => {
    update((s) => ({ ...s, band: said_(line, Date.now()) }));
  }, []);

  const finishConfirm = useCallback((s: AgentSession): AgentSession => {
    const actionId = s.confirm?.actionId;
    return {
      ...s,
      mode: "idle",
      confirm: null,
      // Une seule annulation défait toute la phrase, suppressions comprises (D-094).
      undo: actionId ? freshUndo({ kind: "server", actionId }) : s.undo,
      thread: close(s.thread, Date.now()),
    };
  }, []);

  /** Garder la suppression en cours (D-081, D-094) ; `all` : toutes celles qui restent (fermer l'agent). */
  const keep = useCallback(
    (all: boolean, silent = false) => {
      const s = getSession();
      const confirm = s.confirm;
      if (!confirm) return;
      const kept = all ? confirm.queue : confirm.queue.slice(0, 1);
      kept.forEach((pending) => {
        void server.keep(confirm.actionId, pending);
      });
      haptic("tap");
      const shown = kept.filter((pending) => !screen.visible(pending));
      const rest = confirm.queue.slice(kept.length);
      update((current) => {
        const band =
          !silent && shown[0]
            ? said_(keptLine(locale, shown[0], names), Date.now())
            : current.band;
        if (!rest.length) return { ...finishConfirm(current), band };
        return {
          ...current,
          band,
          confirm: { ...confirm, queue: rest, bornAt: Date.now() },
        };
      });
    },
    [server, screen, locale, names, finishConfirm],
  );

  const confirmYes = useCallback(async () => {
    const s = getSession();
    const confirm = s.confirm;
    const pending = confirm?.queue[0];
    if (!confirm || !pending) return;
    if (!online) {
      haptic("stop");
      say(errorLine(locale, "offlineDelete", Date.now()));
      return;
    }
    haptic("confirm");
    const result = await server.confirm(confirm.actionId, pending);
    screen.showItems(result.items);
    update((current) => {
      const rest = (current.confirm?.queue ?? []).slice(1);
      const line = result.deleted
        ? deletedLine(locale, pending, names)
        : resultLine(
            locale,
            {
              ok: true,
              actions: [],
              actionId: null,
              effects: [],
              pending: [],
              items: [],
              refused: [{ product: pending.key, recipes: result.recipes }],
            },
            names,
            screen.home,
            Date.now(),
          );
      const band = said_(line, Date.now());
      if (!rest.length || !current.confirm)
        return { ...finishConfirm(current), band };
      return {
        ...current,
        band,
        confirm: { ...current.confirm, queue: rest, bornAt: Date.now() },
      };
    });
  }, [online, server, screen, locale, names, say, finishConfirm]);

  const undo = useCallback(async () => {
    const target = getSession().undo?.target;
    if (!target) return;
    haptic("undo");
    update((s) => ({
      ...s,
      undo: null,
      confirm: null,
      mode: s.mode === "confirming" ? "idle" : s.mode,
      band: said_(undoneLine(locale), Date.now()),
    }));
    if (target.kind === "local") {
      target.undo();
      return;
    }
    const result = await server.undo(target.actionId);
    screen.showItems(result.items);
  }, [server, screen, locale]);

  const open = useCallback(() => {
    const s = getSession();
    if (s.mode === "confirming") {
      keep(false); // toucher l'agent garde celle-ci et passe à la suivante (D-081)
      return;
    }
    if (s.mode === "composing" || s.mode === "thinking") return;
    haptic("tap");
    update((current) => {
      const now = Date.now();
      const thread = reopen(current.thread, now);
      // Le fil continue : la dernière réponse de l'agent revient au bandeau, pour le savoir (Thomas, 2026-11-18).
      const last = [...thread.turns].reverse().find((t) => t.by === "agent");
      return {
        ...current,
        mode: "composing",
        thread,
        band: last
          ? { text: last.text, error: false, at: now, sticky: true }
          : current.band,
      };
    });
  }, [keep]);

  const closeAgent = useCallback(() => {
    const s = getSession();
    if (s.mode === "confirming") {
      keep(true);
      return;
    }
    if (s.mode === "idle" || s.mode === "thinking") return;
    update((current) => ({
      ...current,
      mode: "idle",
      draft: "",
      thread: close(current.thread, Date.now()),
    }));
  }, [keep]);

  /** Toucher en dehors : pendant une confirmation, garder celle-ci et passer à la suivante (Thomas, 2026-11-18). */
  const tapOutside = useCallback(() => {
    if (getSession().mode === "confirming") keep(false);
    else closeAgent();
  }, [keep, closeAgent]);

  /** Une goutte de suggestion touchée : le produit s'ajoute en local, la saisie reste ouverte (D-093). */
  const addLocal = useCallback(
    (product: Product) => {
      if (getSession().mode === "confirming") keep(true, true); // une nouvelle phrase vaut non (D-094)
      const undoLocal = screen.addLocal(product);
      update((current) => ({
        ...current,
        mode: "composing",
        draft: "",
        band: null,
        undo: undoLocal
          ? freshUndo({ kind: "local", undo: undoLocal })
          : current.undo,
      }));
    },
    [screen, keep],
  );

  /**
   * Le second temps d'une recette (D-085, D-088) : l'agent continue de réfléchir ; pour une recette à écrire, le
   * bandeau dit laquelle (une correction se tait, D-093). Puis la recette dite au bandeau, la goutte de retour, et
   * le plat qui la montre au centre.
   */
  const writeRecipe = useCallback(
    async (
      text: string,
      task: Extract<AgentAction, { type: "writeRecipe" | "editRecipe" }>,
      result: Extract<AskResult, { ok: true }>,
      requestId: string,
    ) => {
      screen.showItems(result.items);
      const now = Date.now();
      update((s) => ({
        ...s,
        band:
          task.type === "writeRecipe"
            ? said_(
                {
                  text: translate(locale, "agent.say.writing", {
                    title: task.title,
                  }),
                  error: false,
                },
                now,
              )
            : null,
      }));
      const written = await server.recipe(
        task.type === "writeRecipe"
          ? {
              kind: "write",
              request: `${task.title}. ${task.request}`,
              key: null,
              locale,
              requestId,
              listMissing: task.listMissing,
            }
          : {
              kind: "edit",
              request: task.change,
              key: task.recipe,
              locale,
              requestId,
              listMissing: task.listMissing,
            },
      );
      const done = Date.now();
      if (!written.ok) {
        haptic("stop");
        update((s) => ({
          ...s,
          mode: "composing",
          sentence: null,
          draft: text, // la demande revient dans le champ (D-093)
          band: said_(
            errorLine(
              locale,
              written.reason === "budget" ? "budget" : "failed",
              done,
            ),
            done,
          ),
        }));
        return;
      }
      haptic("answer");
      const count = written.listed.length;
      const line = [
        recipeLine(locale, written.recipe),
        count === 0
          ? ""
          : count === 1
            ? translate(locale, "agent.say.listedOne")
            : translate(locale, "agent.say.listedMany", { count }),
      ]
        .filter(Boolean)
        .join(" ");
      update((s) => ({
        ...s,
        mode: "idle",
        sentence: null,
        thread: close(answered(s.thread, line, null), done),
        band: said_({ text: line, error: false }, done),
        undo: freshUndo({ kind: "server", actionId: written.actionId }),
        showRecipe: written.recipe.key,
        addedIngredients: written.added.length
          ? {
              recipe: written.recipe.key,
              keys: written.added,
              until: done + MOTION.dur.undo,
            }
          : null,
      }));
    },
    [screen, server, locale],
  );

  const afterResult = useCallback(
    (text: string, result: AskResult, requestId: string) => {
      const now = Date.now();
      if (!result.ok) {
        haptic("stop");
        update((s) => ({
          ...s,
          mode: "composing",
          sentence: null,
          draft: text, // la phrase refusée revient dans le champ (D-093)
          band: said_(resultLine(locale, result, names, screen.home, now), now),
        }));
        return;
      }
      const recipeTask = result.actions.find(
        (a) => a.type === "writeRecipe" || a.type === "editRecipe",
      );
      if (recipeTask) {
        void writeRecipe(text, recipeTask, result, `${requestId}:recipe`);
        return;
      }
      haptic("answer");
      screen.showItems(result.items);
      const line = said_(
        resultLine(locale, result, names, screen.home, now),
        now,
      );
      const question = result.actions.find((a) => a.type === "ask");
      const answer = result.actions.find((a) => a.type === "answer");
      const changed = result.items.length > 0 || result.effects.length > 0;
      update((s) => {
        const undoDrop =
          result.actionId && changed
            ? freshUndo({ kind: "server", actionId: result.actionId })
            : s.undo;
        if (result.pending.length && result.actionId)
          return {
            ...s,
            mode: "confirming",
            sentence: null,
            band: line,
            undo: undoDrop,
            confirm: {
              actionId: result.actionId,
              queue: result.pending,
              bornAt: now,
            },
          };
        if (question?.type === "ask")
          return {
            ...s,
            mode: "asking",
            sentence: null,
            band: line,
            undo: undoDrop,
            thread: answered(s.thread, question.question, {
              text: question.question,
              options: question.options,
            }),
          };
        // Le fil vit encore 10 s après la réponse, instruction exécutée comprise : « et ajoute-en au panier »
        // se comprend (Thomas, 2026-11-18, change D-080).
        return {
          ...s,
          mode: "idle",
          sentence: null,
          band: line,
          undo: undoDrop,
          thread: close(answered(s.thread, line.text, null), now),
        };
      });
    },
    [locale, names, screen, writeRecipe],
  );

  const submit = useCallback(
    async (input: string) => {
      const s = getSession();
      const filtered = prefilter(input, {
        confirming: s.mode === "confirming",
        undoable: s.undo !== null,
        options: s.thread.question?.options ?? null,
      });
      switch (filtered.kind) {
        case "empty":
          return;
        case "yes":
          void confirmYes();
          return;
        case "no":
          keep(false);
          return;
        case "undo":
          void undo();
          return;
      }
      // Entrée envoie à l'agent, même un mot seul ; sans réseau, rien ne part (Thomas, 2026-11-18).
      const text = filtered.kind === "answer" ? filtered.option : filtered.text;
      if (!online) {
        haptic("stop");
        update((current) => ({
          ...current,
          mode: "composing",
          draft: input,
          band: said_(errorLine(locale, "offline", Date.now()), Date.now()),
        }));
        return;
      }
      if (s.mode === "confirming") keep(true, true);
      const thread = forCall(getSession().thread, Date.now());
      haptic("send");
      update((current) => ({
        ...current,
        mode: "thinking",
        draft: "",
        sentence: text,
        band: null,
        thread: said(current.thread, text),
      }));
      const requestId = newClientId();
      const result = await server.ask({
        requestId,
        text,
        audio: null,
        locale,
        screen: screen.screen,
        centerRecipe: screen.centerRecipe,
        thread,
      });
      afterResult(input, result, requestId);
    },
    [screen, online, locale, server, confirmYes, keep, undo, afterResult],
  );

  // Clavier rangé (retour Android, geste) : la saisie se referme aussi.
  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidHide", () => {
      if (getSession().mode === "composing") closeAgent();
    });
    return () => sub.remove();
  }, [closeAgent]);

  const setDraft = useCallback((draft: string) => {
    update((s) => ({ ...s, draft }));
  }, []);

  const holdConfirm = useCallback(() => {
    const pending = getSession().confirm?.queue[0];
    if (!pending) return;
    haptic("tick");
    say({ text: confirmDetail(locale, pending, names), error: false });
  }, [locale, names, say]);

  return useMemo(
    () => ({
      session,
      online,
      open,
      close: closeAgent,
      tapOutside,
      submit,
      pick: addLocal,
      setDraft,
      confirmYes,
      keep: () => keep(false),
      holdConfirm,
      undo,
    }),
    [
      addLocal,
      session,
      online,
      open,
      closeAgent,
      tapOutside,
      submit,
      setDraft,
      confirmYes,
      keep,
      holdConfirm,
      undo,
    ],
  );
}
