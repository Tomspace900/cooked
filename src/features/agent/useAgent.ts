import { useCallback, useEffect, useMemo, useRef } from "react";
import { Keyboard } from "react-native";
import type { CookingContext } from "@/data/agent";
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
import { MOTION, type PlaceId, VOICE } from "@/design/tokens";
import { haptic } from "@/engine/haptics";
import { useVoiceEvents, voiceDevice } from "@/engine/voice";
import { recipeLine } from "@/features/dish/logic/recipeFacts";
import { type Locale, translate } from "@/i18n/translate";
import { setVoiceLevel } from "@/ui/matter/voiceLevel";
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
  type CookRequest,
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
import {
  audioHeard,
  VOICE_IDLE,
  type VoiceEvent,
  type VoiceState,
  voiceStep,
} from "./logic/voice";

/**
 * Qui tient le micro : le plat et chez toi peuvent être montés tous les deux, ils reçoivent les mêmes événements.
 * `sending` : l'écoute est finie, on attend son fichier audio pour l'envoyer.
 *
 * Exception d'architecture : un état au niveau du module, comme la session de l'agent.
 */
const mic: { owner: symbol | null; sending: boolean } = {
  owner: null,
  sending: false,
};

/** Ce qu'un écran prête à l'agent : où l'on est, et comment montrer ce qui change. */
export type AgentScreen = {
  locale: Locale;
  screen: "dish" | "home" | "store" | "cook";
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
  /** En cuisine : l'étape en cours part avec chaque phrase (D-127, D-128). */
  cooking?: () => CookingContext | null;
};

const said_ = (line: BandLine, now: number) => ({ ...line, at: now });

/**
 * L'agent d'un écran (D-080 à D-084, D-093, D-094) : ouvrir, écrire, envoyer, répondre, confirmer, garder,
 * annuler. La session vit au niveau du module (`agentSession`) ; ce hook la relie au serveur et à l'écran.
 */
/** « steak » et « potatoes.mashed » : une clé d'assemblage que le plat complète (`resolveAssemblyKey`). */
function looseAssemblyKey(base: string, parts: readonly string[]): string {
  return `assembly:${[base, ...parts].join("+")}`;
}

/** Une commande de cuisine, ou cuisiner un plat (D-128) : l'app l'exécute comme un geste. */
function cookRequestOf(actions: readonly AgentAction[]): CookRequest | null {
  const cook = actions.find((a) => a.type === "cook");
  if (cook?.type === "cook")
    return { kind: "cook", recipe: cook.recipe, meals: cook.meals };
  const command = actions.find((a) => a.type === "cookCommand");
  if (command?.type === "cookCommand")
    return {
      kind: "command",
      command: command.command,
      timerTag: command.timerTag,
      note: command.note,
    };
  return null;
}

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
    const mode = getSession().mode;
    if (mode === "confirming") keep(false);
    else if (mode === "handsFree" || mode === "listening")
      voiceRef.current({ kind: "down", at: Date.now(), inside: false });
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
      /** Une variante inventée en maintenant le plat (D-142) : un échec referme l'agent, sans rouvrir la saisie. */
      idea?: { product: string | null; leftover: boolean },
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
              variantOf: task.variantOf,
              idea,
            }
          : {
              kind: "edit",
              request: task.change,
              key: task.recipe,
              locale,
              requestId,
              listMissing: task.listMissing,
              variantOf: null,
            },
      );
      const done = Date.now();
      if (!written.ok) {
        haptic("stop");
        update((s) => ({
          ...s,
          mode: idea ? "idle" : "composing",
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
        written.variantOf
          ? translate(locale, "agent.say.variantOf", {
              title: written.variantOf,
            })
          : "",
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
      // « Montre-moi la quiche » : le plat vient au centre, depuis n'importe quel écran (D-105).
      const shown = result.actions.find(
        (a) => a.type === "showRecipe" || a.type === "showAssembly",
      );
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
          // Le bandeau se tait quand il n'a rien à dire (D-073) : un plat montré se voit.
          band: line.text ? line : null,
          undo: undoDrop,
          thread: close(answered(s.thread, line.text, null), now),
          // Un assemblage montré (D-139) : sa clé, préparations comprises ou non ; le plat la complète.
          cook: cookRequestOf(result.actions) ?? s.cook,
          showRecipe:
            shown?.type === "showRecipe"
              ? shown.recipe
              : shown?.type === "showAssembly"
                ? looseAssemblyKey(shown.base, shown.with)
                : s.showRecipe,
        };
      });
    },
    [locale, names, screen, writeRecipe],
  );

  const submit = useCallback(
    async (input: string, audio?: { data: string; mimeType: string }) => {
      const s = getSession();
      const filtered = prefilter(input, {
        confirming: s.mode === "confirming",
        undoable: s.undo !== null,
        options: s.thread.question?.options ?? null,
      });
      // Dit à voix haute, « oui » ou « annule » se comprend sans l'agent : l'écoute se referme d'abord.
      if (audio && filtered.kind !== "sentence" && filtered.kind !== "answer")
        update((current) => ({ ...current, mode: "idle", sentence: null }));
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
      // Entrée envoie à l'agent, même un mot seul ; sans réseau, rien ne part (Thomas, 2026-11-18). Une phrase
      // dite part en audio : sa transcription ne sert qu'à l'affichage, au pré-filtre et au fil (D-087).
      const text = filtered.kind === "answer" ? filtered.option : filtered.text;
      const spoken = filtered.kind === "answer" ? undefined : audio;
      if (!online) {
        haptic("stop");
        update((current) => ({
          ...current,
          mode: "composing",
          draft: spoken ? "" : input,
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
        text: spoken ? null : text,
        audio: spoken ?? null,
        locale,
        screen: screen.screen,
        centerRecipe: screen.centerRecipe,
        cooking: screen.cooking?.() ?? null,
        thread,
      });
      afterResult(spoken ? "" : input, result, requestId);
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

  // La voix (D-087, D-095) : la machine d'états du geste, le micro, l'audio envoyé.
  const voiceState = useRef<VoiceState>(VOICE_IDLE);
  /** Cet écran, pour savoir si c'est lui qui tient le micro (`mic.owner`). */
  const micId = useRef(Symbol("agent"));
  const words = useRef("");
  /** Le texte tapé avant d'écouter : il revient si l'écoute est annulée (D-095). */
  const draftBefore = useRef<string | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const voiceRef = useRef<(event: VoiceEvent) => void>(() => undefined);

  const stopListening = useCallback((back: "idle" | "draft") => {
    update((s) => ({
      ...s,
      mode:
        back === "draft" && draftBefore.current !== null ? "composing" : "idle",
      draft: back === "draft" ? (draftBefore.current ?? "") : s.draft,
      sentence: null,
    }));
    draftBefore.current = null;
  }, []);

  const startListening = useCallback(async () => {
    if (!voiceDevice.supported() || !(await voiceDevice.allowed())) {
      voiceState.current = VOICE_IDLE;
      haptic("stop");
      say(errorLine(locale, "noMic", Date.now()));
      return;
    }
    // Le doigt s'est déjà levé (un toucher, pendant la demande de permission) : rien à écouter.
    if (voiceState.current.kind === "idle") return;
    const s = getSession();
    draftBefore.current = s.mode === "composing" ? s.draft : null;
    Keyboard.dismiss();
    mic.owner = micId.current;
    mic.sending = false;
    words.current = "";
    voiceDevice.start(locale);
    update((current) => ({
      ...current,
      mode: "listening",
      sentence: "",
      band: null,
      thread: reopen(current.thread, Date.now()),
    }));
  }, [locale, say]);

  const voice = useCallback(
    (event: VoiceEvent) => {
      const step = voiceStep(voiceState.current, event, online);
      voiceState.current = step.state;
      const active =
        step.state.kind !== "idle" && step.state.kind !== "refused";
      if (active && !ticker.current)
        ticker.current = setInterval(
          () => voiceRef.current({ kind: "tick", at: Date.now() }),
          VOICE.tickMs,
        );
      if (!active && ticker.current) {
        clearInterval(ticker.current);
        ticker.current = null;
      }
      step.effects.forEach((effect) => {
        switch (effect) {
          case "drop":
            // Un toucher bref : l'écoute partie à l'appui s'efface, sans vibration ni texte.
            mic.owner = null;
            mic.sending = false;
            voiceDevice.abort();
            stopListening("draft");
            return;
          case "write":
            open();
            return;
          case "listen":
            void startListening();
            return;
          case "held":
            haptic("listen");
            return;
          case "refuse":
            haptic("stop");
            say(errorLine(locale, "noVoice", Date.now()));
            return;
          case "handsFree":
            haptic("handsFree");
            update((s) => ({ ...s, mode: "handsFree" }));
            return;
          case "outside":
            haptic("outside");
            return;
          case "inside":
            haptic("inside");
            return;
          case "send":
            haptic("send");
            setVoiceLevel(null);
            mic.sending = true;
            voiceDevice.stop();
            update((s) => ({ ...s, mode: "thinking" }));
            return;
          case "cancel":
            // Annulée, ou rien d'entendu : rien ne part, le bandeau se tait (D-095).
            haptic("cancel");
            mic.owner = null;
            mic.sending = false;
            voiceDevice.abort();
            stopListening("draft");
            return;
        }
      });
    },
    [online, open, startListening, locale, say, stopListening],
  );
  voiceRef.current = voice;

  useVoiceEvents({
    onWords: (text) => {
      if (mic.owner !== micId.current || mic.sending) return;
      words.current = text;
      update((s) => ({ ...s, sentence: text }));
      if (text) voice({ kind: "voice", at: Date.now() });
    },
    onLevel: (level) => {
      if (mic.sending) return;
      // Le micro parle alors que personne n'écoute (un arrêt reçu trop tôt, une erreur en retard) : il s'arrête.
      // L'agent au repos n'ondule jamais.
      const mode = getSession().mode;
      if (mode !== "listening" && mode !== "handsFree") {
        if (mic.owner === null) voiceDevice.abort();
        return;
      }
      if (mic.owner !== micId.current) return;
      setVoiceLevel(level);
      // On parle : la voix compte comme entendue sans attendre les mots, qui peuvent arriver en retard.
      if (level >= VOICE.speaking) voice({ kind: "voice", at: Date.now() });
    },
    onAudio: (uri) => {
      const mine = mic.owner === micId.current;
      if (mine && mic.sending) {
        mic.owner = null;
        mic.sending = false;
        if (!uri) {
          stopListening("idle");
          return;
        }
        const transcript = words.current;
        draftBefore.current = null;
        void voiceDevice.take(uri).then(
          (data) => {
            // Rien d'entendu dans l'enregistrement : rien ne part, aucun appel (D-095).
            if (!audioHeard(data, atob)) {
              stopListening("idle");
              return;
            }
            void submit(transcript, { data, mimeType: "audio/wav" });
          },
          () => {
            say(errorLine(locale, "failed", Date.now()));
            stopListening("idle");
          },
        );
        return;
      }
      // Une écoute annulée : son fichier part sans être lu (une seule fois, par l'écran qui l'avait).
      if (mine || mic.owner === null) {
        if (mine) mic.owner = null;
        mic.sending = false;
        if (uri) voiceDevice.drop(uri);
      }
    },
    onError: (code) => {
      // Pendant l'envoi, c'est le fichier audio qui décide : la reconnaissance du téléphone, en retard, peut ne
      // rien avoir compris d'une phrase courte (« no-speech ») que le modèle, lui, entendra.
      if (mic.owner !== micId.current || code === "aborted" || mic.sending)
        return;
      mic.owner = null;
      mic.sending = false;
      voiceState.current = VOICE_IDLE;
      if (code === "no-speech") {
        stopListening("draft");
        return;
      }
      haptic("stop");
      say(errorLine(locale, "failed", Date.now()));
      stopListening("draft");
    },
  });

  /** TalkBack « parler » : l'écoute démarre en mains libres, jusqu'au silence (D-059, D-087). */
  const talk = useCallback(() => {
    if (!online) {
      haptic("stop");
      say(errorLine(locale, "noVoice", Date.now()));
      return;
    }
    const now = Date.now();
    voiceState.current = {
      kind: "handsFree",
      fingerDown: false,
      inside: true,
      heard: false,
      voiceAt: now,
      upAt: now,
    };
    voice({ kind: "tick", at: now });
    void startListening().then(() =>
      update((s) => (s.mode === "listening" ? { ...s, mode: "handsFree" } : s)),
    );
  }, [online, locale, say, voice, startListening]);

  const setDraft = useCallback((draft: string) => {
    update((s) => ({ ...s, draft }));
  }, []);

  const holdConfirm = useCallback(() => {
    const pending = getSession().confirm?.queue[0];
    if (!pending) return;
    haptic("tick");
    say({ text: confirmDetail(locale, pending, names), error: false });
  }, [locale, names, say]);

  /**
   * Maintenir un plat sans autre variante, ou au bout du cycle (D-142) : l'agent invente une variante avec le frigo.
   * Il réfléchit (D-088), puis elle arrive au centre par le portail ; gardée, liée au plat de départ.
   */
  const invent = useCallback(
    (title: string, request: string, variantOf: string | null) => {
      if (getSession().mode !== "idle") return;
      const now = Date.now();
      update((s) => ({
        ...s,
        mode: "thinking",
        sentence: null,
        band: said_(
          {
            text: translate(locale, "agent.say.inventing", { title }),
            error: false,
          },
          now,
        ),
      }));
      void writeRecipe(
        "",
        {
          type: "writeRecipe",
          title,
          request,
          listMissing: false,
          variantOf,
        },
        {
          ok: true,
          actions: [],
          actionId: null,
          effects: [],
          pending: [],
          refused: [],
          items: [],
        },
        newClientId(),
        { product: null, leftover: false },
      );
    },
    [locale, writeRecipe],
  );

  return useMemo(
    () => ({
      session,
      online,
      invent,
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
      voice: (event: {
        kind: "down" | "move" | "up";
        at: number;
        inside: boolean;
      }) => voiceRef.current(event),
      talk,
    }),
    [
      invent,
      talk,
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
