import { useCallback, useEffect, useMemo, useState } from "react";
import { useFinishCooking } from "@/data/agent";
import { newClientId } from "@/data/items";
import { useProducts } from "@/data/products";
import { DISH, THEMES, type ThemeName } from "@/design/tokens";
import { haptic } from "@/engine/haptics";
import { errorLine } from "@/features/agent/agentMessages";
import { freshUndo, update } from "@/features/agent/agentSession";
import { breakable } from "@/features/dish/dishScene";
import { titleInk } from "@/features/dish/logic/ink";
import { useLocale } from "@/i18n/useLocale";
import { EndStage } from "@/ui/EndStage";
import { MealsBubble } from "@/ui/MealsBubble";
import { cookSessionStore } from "./cookSessionStore";
import { type CookSession, previousStep } from "./logic/cookSession";
import {
  cookedIngredients,
  defaultLeftovers,
  endA11y,
  endIngredients,
} from "./logic/ending";

type Props = {
  session: CookSession;
  theme: ThemeName;
  scale: number;
  originY: number;
  width: number;
  height: number;
  calm: boolean;
  /** « C'est fini, il reste du poulet mais plus de riz » dit sur cet écran : la fin part avec cette précision (D-136). */
  finishNote: { note: string | null; at: number } | null;
};

type Outcome = {
  finished: string[];
  lowered: string[];
  leftover: string | null;
};

/**
 * L'écran de fin (D-133) : régler les restes, puis tirer le noyau vers l'agent. Un seul appel à l'agent porte la
 * recette, le nombre de repas, les restes et le stock ; il écrit tout, la goutte de retour annule tout. À la
 * réponse, les ingrédients se rangent, puis la séance se ferme et le plat revient. Pas de branche hors ligne
 * (D-134).
 */
export function EndScreen({
  session,
  theme,
  scale,
  originY,
  width,
  height,
  calm,
  finishNote,
}: Props) {
  const { locale, t } = useLocale();
  const catalog = useProducts();
  const finish = useFinishCooking();
  const [leftovers, setLeftovers] = useState(() => defaultLeftovers(session));
  const [phase, setPhase] = useState<"idle" | "waiting" | "done">("idle");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const ingredients = useMemo(
    () => endIngredients(session, catalog, locale),
    [session, catalog, locale],
  );
  const a11y = endA11y(locale, session.dish.short, leftovers);

  const back = useCallback(() => {
    const current = cookSessionStore.get();
    const previous = current && previousStep(current, Date.now());
    if (!previous) return;
    haptic("take");
    cookSessionStore.set(previous);
  }, []);

  const confirm = useCallback(
    async (note: string | null = null) => {
      if (phase !== "idle") return;
      haptic("confirm");
      setPhase("waiting");
      update((s) => ({ ...s, mode: "thinking", sentence: null }));
      const result = await finish({
        recipeKey: session.dish.key,
        title: session.dish.title,
        short: session.dish.short,
        locale,
        meals: session.meals,
        portions: leftovers,
        ingredients: cookedIngredients(session),
        note,
        audio: null,
        requestId: newClientId(),
      });
      const now = Date.now();
      if (!result.ok) {
        haptic("stop");
        update((s) => ({
          ...s,
          mode: "idle",
          band: {
            ...errorLine(
              locale,
              result.reason === "budget" ? "budget" : "failed",
              now,
            ),
            at: now,
          },
        }));
        setPhase("idle");
        return;
      }
      haptic("answer");
      update((s) => ({
        ...s,
        mode: "idle",
        band: { text: result.summary, error: false, at: now },
        undo: result.actionId
          ? freshUndo({ kind: "server", actionId: result.actionId })
          : s.undo,
      }));
      setOutcome({
        finished: result.finished,
        lowered: result.lowered,
        leftover: result.leftover?.color ?? null,
      });
      setPhase("done");
      // Le temps de voir les ingrédients se ranger, puis la séance se ferme : le plat revient.
      setTimeout(() => cookSessionStore.set(null), DISH.end.leaveAfter);
    },
    [phase, finish, session, locale, leftovers],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: une fois par phrase dite.
  useEffect(() => {
    if (finishNote) void confirm(finishNote.note);
  }, [finishNote]);

  const drops = ingredients.map((drop) => {
    const order = outcome?.finished.indexOf(drop.product) ?? -1;
    return {
      ...drop,
      fate:
        order >= 0
          ? ("finished" as const)
          : outcome?.lowered.includes(drop.product)
            ? ("lowered" as const)
            : ("stay" as const),
      order: Math.max(0, order),
    };
  });
  const stops = session.dish.colors.gradients[0]?.stops ?? [];
  const word = t(leftovers === 1 ? "end.word.one" : "end.word.many");

  return (
    <EndStage
      theme={theme}
      scale={scale}
      originY={originY}
      width={width}
      height={height}
      calm={calm}
      title={breakable(session.dish.title)}
      dishInk={titleInk(session.dish.colors)}
      themeInk={THEMES[theme].ink}
      liquid={stops.map((s) => s.color)}
      aura={session.dish.colors.aura}
      drops={drops}
      leftover={leftovers > 0 ? (outcome?.leftover ?? null) : null}
      level={session.meals > 0 ? leftovers / session.meals : 0}
      outro={phase === "done"}
      waiting={phase !== "idle"}
      onConfirm={() => void confirm()}
      onBack={back}
      onLift={() => haptic("lift")}
      accessibilityLabel={a11y.core.label}
      accessibilityActions={a11y.core.actions}
      onAccessibilityAction={(name) => {
        if (name === "finish") void confirm();
        else back();
      }}
      bubble={
        phase === "idle" ? (
          <MealsBubble
            count={leftovers}
            word={word}
            ink={titleInk(session.dish.colors)}
            aura={session.dish.colors.aura}
            stops={stops}
            frozen={false}
            calm={calm}
            scale={scale}
            originY={originY}
            min={0}
            max={session.meals}
            onChange={(n) => {
              haptic("tick");
              setLeftovers(n);
            }}
            onRefuse={() => haptic("stop")}
            onTap={() => haptic("tap")}
            accessibilityLabel={a11y.bubble.label}
            accessibilityValue={a11y.bubble.value}
          />
        ) : null
      }
    />
  );
}
