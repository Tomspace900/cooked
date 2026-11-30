import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  type NewItem,
  newClientId,
  useItems,
  useItemWriter,
} from "@/data/items";
import { useProducts } from "@/data/products";
import { type Recipe, usePushedDishes, useRecipes } from "@/data/recipes";
import { useServerTrouble } from "@/data/serverTrouble";
import {
  DESTINATIONS,
  DISH,
  FRAME,
  FRESHNESS,
  MOTION,
  THEMES,
  TIMER_BUBBLES,
  TYPE,
} from "@/design/tokens";
import { type HapticName, haptic } from "@/engine/haptics";
import type { DishEvent } from "@/engine/physics/dishStage";
import { useDishStage } from "@/engine/useDishStage";
import { agentA11y } from "@/features/agent/agentA11y";
import {
  cookDone,
  quietAgent,
  recipeShown,
  useAgentSession,
} from "@/features/agent/agentSession";
import {
  agentNames,
  layerState,
  useAgentLine,
} from "@/features/agent/agentView";
import { useAgent } from "@/features/agent/useAgent";
import {
  cookScreen,
  cookSessionStore,
  useCookSession,
} from "@/features/cook/cookSessionStore";
import { ringingTimers } from "@/features/cook/logic/alarmPlan";
import {
  type CookDish,
  hasActiveTimer,
  isActive,
  isRinging,
  remainingSec,
  setMeals,
  startSession,
} from "@/features/cook/logic/cookSession";
import { countdown, levelOf } from "@/features/cook/logic/cookView";
import { useNow } from "@/features/cook/useNow";
import { agentDrops } from "@/features/fridge/logic/agentEntry";
import {
  isAlreadyListed,
  matchProducts,
  resolveTyped,
} from "@/features/fridge/logic/matcher";
import { homeTraits } from "@/features/fridge/logic/places";
import { ambientVoice } from "@/features/trouble/troubleMessages";
import type { MessageKey } from "@/i18n/translate";
import { useLocale } from "@/i18n/useLocale";
import { AgentLayer } from "@/ui/AgentLayer";
import { Band } from "@/ui/Band";
import { DishLabels } from "@/ui/DishLabels";
import { MealsBubble } from "@/ui/MealsBubble";
import { DishCanvas } from "@/ui/matter/DishCanvas";
import { useAgentMatter } from "@/ui/matter/useAgentMatter";
import { PortalFade } from "@/ui/PortalFade";
import { TimerBubbles } from "@/ui/TimerBubbles";
import { useDaylight } from "@/ui/useDaylight";
import { useAccessibilityPreferences } from "@/ui/usePreferences";
import { DishA11yLayer } from "./DishA11yLayer";
import { mealsA11y, mealsWord } from "./dishA11y";
import {
  type DishNotice,
  dishNoticeText,
  dishReason,
  dishWhisper,
  dropTap,
  leftoverSince,
} from "./dishMessages";
import { dishScene } from "./dishScene";
import { HourScrubZone } from "./HourScrubZone";
import {
  addPart,
  composeAssembly,
  isAssemblyKey,
  leftoverDishOf,
  parseAssemblyKey,
  proposedAssemblies,
  replacePart,
  resolveAssemblyKey,
  type Stock,
} from "./logic/assembly";
import {
  arrangeDeck,
  dealDeck,
  hangingDrops,
  momentStamp,
  moodChoices,
  nextVariant,
  pushedNow,
  pushKeyOf,
  rankDishes,
  staplesOf,
  swapToVariant,
  withCore,
  withoutPushed,
  withPushed,
} from "./logic/deck";
import { familyMoods } from "./logic/family";
import { clockText } from "./logic/hourScrub";
import { bodyStops, titleInk } from "./logic/ink";
import { matchRecipes } from "./logic/recipeSearch";
import { useDemoRecipes } from "./useDemoRecipes";
import { useHourScrub } from "./useHourScrub";
import { useIdeas } from "./useIdeas";

const WEEKDAY_LETTERS = 3;
/** Une goutte de suggestion qui nomme une recette, et non un produit. */
const RECIPE_DROP = "recipe:";
/** La clé d'une goutte d'ingrédient sur la toile. */
const DROP_PREFIX = "drop:";
/** Trois gouttes de suggestion au plus, comme chez toi. */
const MAX_SUGGESTIONS = 3;
/** Les noms du plat sous le voile de l'agent : à peine visibles, comme les bulles. */
const VEILED_TEXT = 0.25;

/** Les lignes de l'accroche qui tiennent entre sa place et le haut des humeurs (au moins une). */
function pitchLines(frameHeight: number): number {
  const moodsTop =
    frameHeight - Math.max(...DISH.moods.map((m) => m.fromBottom)) - DISH.moodR;
  const room = moodsTop - DISH.pitchTop;
  return Math.max(
    1,
    Math.floor(room / (TYPE.dishPitch * DISH.pitchLineHeight)),
  );
}

/** La copie d'une recette pour la séance (D-128) : la séance garde ses étapes, même si la recette change. */
function cookDishOf(recipe: Recipe): CookDish {
  const { updatedAt, lastCookedAt, ...dish } = recipe;
  return dish;
}

/**
 * Le plat du moment (Phase 2, sans IA) : le deck calculé sur le vrai frigo (D-048 à D-051), en goo continu
 * (D-040). Les gestes vivent sur le thread UI (`useDishStage`) ; l'écran reçoit des événements discrets et
 * change le deck, le bandeau et les courses.
 */
export function DishScreen({ hour }: { hour?: number }) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // L'heure qu'on fait glisser (D-058) passe avant le paramètre de mesure `hour`.
  const scrub = useHourScrub();
  const daylight = useDaylight(scrub.hour ?? hour);
  const { calm, screenReader } = useAccessibilityPreferences();
  const serverStuck = useServerTrouble();
  const recipes = useRecipes();
  const items = useItems();
  const catalog = useProducts();
  const staples = useMemo(() => staplesOf(catalog), [catalog]);
  const writer = useItemWriter();
  const [stored, savePushed] = usePushedDishes();
  const [chosen, setChosen] = useState<string[] | null>(null);
  /** Le nombre de repas réglé pour le plat du moment (D-124) : il revient à celui de la recette quand le plat change. */
  const [mealsFor, setMealsFor] = useState<{ key: string; n: number } | null>(
    null,
  );
  const [notice, setNotice] = useState<{ text: string; id: number } | null>(
    null,
  );
  useDemoRecipes(locale);
  useIdeas(items, recipes, catalog, staples, locale);
  // La séance de cuisine (D-122) : son plat reste au centre ; un minuteur qui tourne verrouille le plat.
  const cooking = useCookSession();
  const locked = !!cooking && hasActiveTimer(cooking);
  const timersShown = !!cooking && cooking.timers.some(isActive);
  const tick = useNow(MOTION.dur.cookTick, timersShown);
  // Un minuteur fini sonne : le bandeau le dit, sur le plat aussi (D-127).
  const ringing = ringingTimers(cooking, tick);

  const th = THEMES[daylight.theme];
  const scale = width / FRAME.width;
  const originY = insets.top;
  const frameHeight = (height - originY) / scale;

  // L'heure de la lumière fait foi pour le moment ; les plats poussés restent sous le vrai moment (D-058).
  // biome-ignore lint/correctness/useExhaustiveDependencies: recalculé à chaque minute de lumière.
  const now = useMemo(() => Date.now(), [daylight.hour, items, recipes]);
  const today = useMemo(() => new Date(now), [now]);
  const stamp = momentStamp(today);
  const pushed = useMemo(() => pushedNow(stored, stamp), [stored, stamp]);

  // Les assemblages (D-137, D-139) : ceux que le frigo appelle, ceux choisis par un geste, celui qu'on cuisine.
  const stock = useMemo<Stock>(
    () => ({
      items: items ?? [],
      now,
      staples,
      urgentDays: FRESHNESS.urgentDays,
    }),
    [items, now, staples],
  );
  const cookingAssembly =
    cooking && isAssemblyKey(cooking.dish.key) ? cooking.dish.key : null;
  const assemblies = useMemo(() => {
    const keys = [
      ...proposedAssemblies(catalog, stock).map((a) =>
        composeAssembly(a, catalog, locale),
      ),
      ...[...(chosen ?? []), ...(cookingAssembly ? [cookingAssembly] : [])]
        .filter(isAssemblyKey)
        .flatMap((key) => {
          const parsed = parseAssemblyKey(key, catalog);
          return parsed ? [composeAssembly(parsed, catalog, locale)] : [];
        }),
    ];
    return keys.filter(
      (recipe, i) => keys.findIndex((r) => r.key === recipe.key) === i,
    );
  }, [catalog, stock, chosen, cookingAssembly, locale]);
  const ranked = useMemo(
    () =>
      rankDishes(
        [...(recipes ?? []), ...assemblies],
        items ?? [],
        now,
        daylight.moment,
        staples,
      ),
    [recipes, assemblies, items, now, daylight.moment, staples],
  );
  const dealt = useMemo(() => dealDeck(ranked, pushed), [ranked, pushed]);
  const deck = useMemo(
    () => arrangeDeck(ranked, dealt.deck, chosen, pushed),
    [ranked, dealt, chosen, pushed],
  );
  const core = deck[0] ?? null;
  // Le nombre de repas (D-124, D-132, D-154) : celui de la séance, qui se corrige ici, sinon le choix fait pour ce
  // plat, sinon la recette.
  const cookingHere = !!cooking && cooking.dish.key === core?.recipe.key;
  const meals = !core
    ? 1
    : cookingHere
      ? cooking.meals
      : mealsFor?.key === core.recipe.key
        ? mealsFor.n
        : core.recipe.meals;
  const showMeals = !!core && core.recipe.scalable;
  // Les ingrédients qu'une correction de l'agent vient d'ajouter pendent d'abord au plat, 10 s (D-096).
  const fresh = useAgentSession().addedIngredients;
  const [freshTick, setFreshTick] = useState(0);
  const coreKey = core?.recipe.key;
  // biome-ignore lint/correctness/useExhaustiveDependencies: relu quand les 10 s passent (freshTick).
  const freshKeys = useMemo(
    () =>
      fresh && coreKey === fresh.recipe && Date.now() < fresh.until
        ? fresh.keys
        : [],
    [fresh, coreKey, freshTick],
  );
  useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(
      () => setFreshTick((n) => n + 1),
      Math.max(0, fresh.until - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [fresh]);
  // Des restes plat entier n'ont pas d'ingrédients à montrer (D-135) : seulement depuis quand ils sont au frigo.
  const drops = useMemo(
    () =>
      core && !leftoverDishOf(core.recipe.key, catalog)
        ? hangingDrops(core, items ?? [], now, freshKeys)
        : [],
    [core, items, now, freshKeys, catalog],
  );
  // Une humeur cherche d'abord dans la famille du plat au centre (D-138).
  const family = useMemo(
    () => familyMoods(core ?? undefined, ranked, catalog, stock, locale),
    [core, ranked, catalog, stock, locale],
  );
  const moods = useMemo(
    () => moodChoices(ranked, pushed, family),
    [ranked, pushed, family],
  );
  const throwable = !!core && isAssemblyKey(core.recipe.key);

  const scene = useMemo(
    () =>
      dishScene({
        locale,
        theme: daylight.theme,
        deck,
        drops,
        moods,
        now,
        today,
        frameHeight,
        catalog,
        throwable,
      }),
    [
      throwable,
      locale,
      daylight.theme,
      deck,
      drops,
      moods,
      now,
      today,
      frameHeight,
      catalog,
    ],
  );

  // Un nouveau moment : les choix faits à la main ne valent plus.
  // biome-ignore lint/correctness/useExhaustiveDependencies: déclenché par le changement de moment seul.
  useEffect(() => setChosen(null), [daylight.moment]);

  const say = useCallback((text: string) => {
    quietAgent();
    setNotice({ text, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), MOTION.dur.toast);
    return () => clearTimeout(timer);
  }, [notice]);
  const tell = useCallback(
    (n: DishNotice, feel: HapticName) => {
      haptic(feel);
      say(dishNoticeText(locale, n));
    },
    [locale, say],
  );

  // Toute la base poussée pour ce moment : nouvelle fournée (D-049).
  useEffect(() => {
    if (!dealt.renewed) return;
    savePushed({ stamp, keys: [] });
    setChosen(null);
    say(dishNoticeText(locale, { kind: "newBatch" }));
  }, [dealt.renewed, savePushed, stamp, locale, say]);

  // Les gestes lisent l'état courant sans recréer la matière.
  const state = useRef({
    deck,
    ranked,
    drops,
    moods,
    stored,
    stamp,
    chosen,
    catalog,
    stock,
    meals,
  });
  state.current = {
    deck,
    ranked,
    drops,
    moods,
    stored,
    stamp,
    chosen,
    catalog,
    stock,
    meals,
  };
  const shiverRef = useRef<() => void>(() => undefined);
  /** Le portail de la cuisine, tenu par le moteur du plat, créé après `openCooking`. */
  const openCookRef = useRef<() => void>(() => undefined);
  const agentRef = useRef<() => void>(() => undefined);

  /** Le plat d'où part le cycle des variantes (D-105) : maintenir encore passe à la suivante. */
  const variantFrom = useRef<string | null>(null);
  /** L'assemblage d'avant une goutte jetée : toucher son ombre le ramène (D-147). */
  const thrownFrom = useRef<string | null>(null);
  /** Un plat demandé explicitement (maintenir, le nommer) vient au centre même s'il a été poussé (D-105). */
  const unpush = useCallback(
    (key: string) => {
      const s = state.current;
      if (pushedNow(s.stored, s.stamp).includes(key))
        savePushed(withoutPushed(s.stored, s.stamp, key));
    },
    [savePushed],
  );

  /** Un changement de plat refusé : un minuteur tourne (D-122). Le noyau frémit, sans texte. */
  const refuse = useCallback(() => {
    shiverRef.current();
    haptic("stop");
  }, []);
  /** Changer de plat : refusé si un minuteur tourne, sinon la séance est abandonnée, rien n'est retiré (D-122). */
  const blocked = useCallback((): boolean => {
    const current = cookSessionStore.get();
    if (current && hasActiveTimer(current)) {
      refuse();
      return true;
    }
    return false;
  }, [refuse]);
  const abandon = useCallback(() => {
    const current = cookSessionStore.get();
    if (current && !hasActiveTimer(current)) cookSessionStore.set(null);
  }, []);

  /** Ouvrir la cuisine du plat au centre, ou reprendre sa séance (D-122). */
  const openCooking = useCallback(() => {
    const s = state.current;
    const fit = s.deck[0];
    if (!fit) return;
    const current = cookSessionStore.get();
    if (current?.dish.key !== fit.recipe.key) {
      if (current && hasActiveTimer(current)) {
        refuse();
        return;
      }
      cookSessionStore.set(
        startSession(cookDishOf(fit.recipe), s.meals, Date.now()),
      );
    }
    // Le noyau éclate vers toi, comme le point vers chez toi, puis la cuisine s'ouvre (Thomas, 2026-11-27).
    haptic("take");
    openCookRef.current();
    setTimeout(() => router.push("/cook"), MOTION.dur.navigateAfter);
  }, [refuse, router]);

  /** Des restes mangés (D-135) : les portions de la bulle sont retirées, en local, comme « fini » au frigo. */
  const eat = useCallback(
    (product: string, count: number) => {
      const item = (items ?? []).find(
        (i) =>
          i.catalogKey === product &&
          i.state === "have" &&
          i.removedAt === undefined,
      );
      if (!item) return false;
      const left = (item.portions ?? 1) - count;
      haptic("absorb");
      writer.update(
        item.clientId,
        left > 0 ? { portions: left } : { removedAt: Date.now() },
      );
      say(t("dish.say.eaten", { count }));
      return left <= 0;
    },
    [items, writer, say, t],
  );

  const onEvents = useCallback(
    (events: DishEvent[]) => {
      const s = state.current;
      const keysOf = (fits: typeof s.deck) => fits.map((f) => f.recipe.key);
      events.forEach((e) => {
        switch (e.kind) {
          case "lift":
            haptic("lift");
            return;
          case "holdStart":
          case "enter":
            haptic("tick");
            return;
          case "corePull": {
            // Des restes tirés vers l'agent : « mangé », les portions de la bulle sont retirées, en local (D-135).
            const fit = s.deck[0];
            const leftover = fit
              ? leftoverDishOf(fit.recipe.key, s.catalog)
              : null;
            if (fit && leftover) {
              // Les dernières portions mangées : les restes quittent le centre.
              if (eat(leftover.key, s.meals))
                setChosen(
                  s.chosen?.filter((key) => key !== fit.recipe.key) ?? null,
                );
              return;
            }
            openCooking();
            return;
          }
          case "coreTap":
            openCooking();
            return;
          case "refused":
            haptic("stop");
            return;
          case "coreHold": {
            if (blocked()) return;
            // Sur un assemblage, maintenir ajoute un élément de ses accords (D-147).
            const assembled = s.deck[0]
              ? parseAssemblyKey(s.deck[0].recipe.key, s.catalog)
              : null;
            if (assembled) {
              const grown = addPart(assembled, s.catalog, s.stock);
              if (!grown) {
                shiverRef.current();
                tell({ kind: "noVariant" }, "stop");
                return;
              }
              abandon();
              const recipe = composeAssembly(grown, s.catalog, locale);
              setChosen([recipe.key, ...keysOf(s.deck.slice(1))]);
              tell({ kind: "variant", recipe }, "mutate");
              return;
            }
            const fit = s.deck[0];
            const next = fit
              ? nextVariant(s.ranked, fit, variantFrom.current)
              : null;
            // Pas de variante : le noyau frémit, l'agent n'est pas appelé (D-149).
            if (!next) {
              shiverRef.current();
              tell({ kind: "noVariant" }, "stop");
              return;
            }
            abandon();
            variantFrom.current = next.origin;
            unpush(next.fit.recipe.key);
            setChosen(keysOf(swapToVariant(s.deck, next.fit)));
            tell({ kind: "variant", recipe: next.fit.recipe }, "mutate");
            return;
          }
          case "pushed":
            abandon();
            haptic("throw");
            savePushed(withPushed(s.stored, s.stamp, pushKeyOf(e.key)));
            setChosen(s.chosen?.filter((key) => key !== e.key) ?? null);
            return;
          case "promote": {
            const fit = s.deck.find((f) => f.recipe.key === e.key);
            if (!fit) return;
            abandon();
            haptic("take");
            setChosen(keysOf(withCore(s.deck, fit)));
            return;
          }
          case "mood": {
            const choice = s.moods.find((m) => `mood:${m.mood}` === e.key);
            if (!choice) return;
            // L'humeur amène le plat déjà au centre : le bandeau ne promet pas un changement qui n'a pas lieu.
            if (choice.fit.recipe.key === s.deck[0]?.recipe.key) {
              tell({ kind: "moodSame", mood: choice.mood }, "absorb");
              return;
            }
            abandon();
            setChosen(keysOf(withCore(s.deck, choice.fit)));
            tell({ kind: "mood", mood: choice.mood }, "absorb");
            return;
          }
          case "drop": {
            const drop = s.drops.find((d) => `drop:${d.catalogKey}` === e.key);
            const recipe = s.deck[0]?.recipe;
            if (!drop || !recipe) return;
            const { message, write } = dropTap(drop, {
              locale,
              now: Date.now(),
              today: new Date(),
              recipe,
              newId: newClientId,
              catalog: s.catalog,
            });
            haptic(write?.kind === "create" ? "confirm" : "tap");
            say(message);
            if (write?.kind === "create") writer.create(write.item);
            if (write?.kind === "update")
              writer.update(write.clientId, write.patch);
            return;
          }
          case "dropThrown": {
            // Jeter une goutte d'assemblage la remplace par un autre élément du même rôle (D-147).
            const current = s.deck[0]?.recipe.key;
            const assembled = current
              ? parseAssemblyKey(current, s.catalog)
              : null;
            const product = e.key.slice(DROP_PREFIX.length);
            const next = assembled
              ? replacePart(assembled, product, s.catalog, s.stock)
              : null;
            if (!next || !current || blocked()) {
              haptic("stop");
              setChosen(s.chosen ? [...s.chosen] : null);
              return;
            }
            abandon();
            haptic("throw");
            thrownFrom.current = current;
            setChosen([
              composeAssembly(next, s.catalog, locale).key,
              ...keysOf(s.deck.slice(1)),
            ]);
            return;
          }
          case "ghost": {
            const before = thrownFrom.current;
            thrownFrom.current = null;
            if (!before) return;
            haptic("take");
            setChosen([before, ...keysOf(s.deck.slice(1))]);
            return;
          }
          case "agent":
            agentRef.current();
            return;
          case "seedLift":
            haptic("lift");
            return;
          case "portal":
            haptic("confirm");
            setTimeout(() => router.push("/fridge"), MOTION.dur.navigateAfter);
            return;
        }
      });
    },
    [
      locale,
      router,
      say,
      savePushed,
      tell,
      writer,
      unpush,
      abandon,
      blocked,
      openCooking,
      eat,
    ],
  );

  const palette = useMemo(
    () => scene.blobs.map((b) => b.glass?.color ?? b.glow),
    [scene.blobs],
  );
  const controller = useDishStage(scene.blobs, {
    calm,
    scale,
    originY,
    height: frameHeight,
    onEvents,
  });
  shiverRef.current = controller.shiver;
  openCookRef.current = controller.openCook;
  const { setLocked } = controller;
  useEffect(() => setLocked(locked), [locked, setLocked]);
  // Le plat cuisiné reste au centre tant que la séance est gardée (D-122).
  const cookingKey = cooking?.dish.key;
  useEffect(() => {
    if (!cookingKey || coreKey === cookingKey) return;
    if (ranked.some((fit) => fit.recipe.key === cookingKey))
      setChosen([cookingKey]);
  }, [cookingKey, coreKey, ranked]);

  const nameOf = useMemo(
    () => agentNames(locale, catalog, recipes ?? []),
    [locale, catalog, recipes],
  );
  /**
   * Sur le plat, un produit seul tapé va sur la liste (Thomas, 2026-11-18) : le plat n'a ni maison ni magasin.
   * Rend de quoi l'annuler (goutte de retour, D-082).
   */
  const addToList = useCallback(
    (text: string): (() => void) | null => {
      const typed = resolveTyped(text, catalog);
      if (!typed) return null;
      const short = typed.catalogKey
        ? nameOf.product(typed.catalogKey)
        : (typed.text ?? "");
      if (isAlreadyListed(items ?? [], typed)) {
        haptic("stop");
        say(t("say.alreadyListed", { short }));
        return null;
      }
      const item: NewItem = {
        clientId: newClientId(),
        catalogKey: typed.catalogKey,
        text: typed.text,
        aisle: typed.aisle,
        state: "buy",
        color: typed.color,
        quantity: 0,
        isReserve: typed.isReserve,
        why: t("why.typed"),
        source: "told",
      };
      writer.create(item);
      haptic("confirm");
      say(t("agent.say.listed", { short }));
      return () => writer.update(item.clientId, { removedAt: Date.now() });
    },
    [catalog, items, nameOf, say, t, writer],
  );
  const agent = useAgent({
    locale,
    screen: "dish",
    centerRecipe: core?.recipe.key ?? null,
    names: nameOf,
    home: (key) =>
      homeTraits({ catalogKey: key, aisle: "grocery" }, catalog).place,
    addLocal: (product) => addToList(product.name[locale]),
    // Le plat se recalcule sur les items : il n'a pas de bulle à faire partir ni arriver.
    showItems: () => undefined,
    visible: (pending) =>
      pending.kind === "recipe" && pending.key === core?.recipe.key,
  });
  agentRef.current = agent.open;

  // Une recette que l'agent vient d'écrire ou de corriger arrive au centre du plat, dès qu'elle est là (D-085).
  const showRecipe = agent.session.showRecipe;
  useEffect(() => {
    if (!showRecipe) return;
    // Pendant un minuteur, la recette attend la fin de la séance (D-131).
    if (locked) return;
    // Un assemblage nommé (« steak », « plutôt avec des pâtes ») : sa clé se complète (D-139).
    const assembled = resolveAssemblyKey(showRecipe, catalog, stock);
    const key = assembled
      ? composeAssembly(assembled, catalog, locale).key
      : showRecipe;
    if (!assembled && !ranked.some((fit) => fit.recipe.key === key)) return;
    abandon();
    unpush(key);
    setChosen([key]);
    recipeShown();
  }, [showRecipe, ranked, unpush, locked, abandon, catalog, stock, locale]);
  // « On fait le curry pour 2 repas » (D-121, D-128) : le plat vient au centre et la cuisine s'ouvre pour 2.
  const cookRequest = agent.session.cook;
  useEffect(() => {
    if (!cookRequest) return;
    // Une commande de cuisine est à la cuisine ; dite ailleurs, elle s'efface.
    if (cookRequest.kind !== "cook") {
      if (!cookScreen.open) cookDone();
      return;
    }
    cookDone();
    if (blocked()) return;
    const assembled = resolveAssemblyKey(cookRequest.recipe, catalog, stock);
    const recipe = assembled
      ? composeAssembly(assembled, catalog, locale)
      : recipes?.find((r) => r.key === cookRequest.recipe);
    if (!recipe) return;
    const meals = recipe.scalable
      ? Math.min(
          DISH.meals.max,
          Math.max(DISH.meals.min, cookRequest.meals ?? recipe.meals),
        )
      : recipe.meals;
    abandon();
    unpush(recipe.key);
    setChosen([recipe.key]);
    cookSessionStore.set(startSession(cookDishOf(recipe), meals, Date.now()));
    haptic("take");
    router.push("/cook");
  }, [
    cookRequest,
    blocked,
    abandon,
    unpush,
    catalog,
    stock,
    locale,
    recipes,
    router,
  ]);

  /** Une recette nommée sur le plat : au centre, même poussée, et la saisie se referme (D-105). */
  const showNamed = (key: string) => {
    // Une base nommée amène son assemblage (D-139), comme une recette nommée (D-106).
    const assembled = resolveAssemblyKey(key, catalog, stock);
    if (assembled) {
      if (blocked()) return;
      const shown = composeAssembly(assembled, catalog, locale).key;
      abandon();
      haptic("take");
      agent.close();
      unpush(shown);
      setChosen([shown, ...deck.slice(0, 2).map((f) => f.recipe.key)]);
      return;
    }
    const fit = ranked.find((f) => f.recipe.key === key);
    if (!fit || blocked()) return;
    abandon();
    haptic("take");
    agent.close();
    unpush(key);
    setChosen(withCore(deck, fit).map((f) => f.recipe.key));
  };
  const agentLine = useAgentLine(agent.session);
  const agentMatter = useAgentMatter();
  // Les gouttes de suggestion, comme chez toi : en toucher une ajoute le produit à la liste, sans l'agent. Une
  // recette nommée vient d'abord, une recette qui contient seulement le mot après les produits ; la toucher la met
  // au centre (D-106).
  const draft = agent.session.draft;
  const composing = agent.session.mode === "composing";
  const suggestions = useMemo(() => {
    if (!composing) return [];
    const { named, mentioned } = matchRecipes(draft, recipes ?? []);
    const recipeDrop = (recipe: Recipe) => ({
      key: `${RECIPE_DROP}${recipe.key}`,
      label: recipe.short,
      color: recipe.colors.aura,
      listed: false,
      accessibilityLabel: t("a11y.drop.showRecipe", { label: recipe.title }),
    });
    // Une base tapée propose d'abord son assemblage (D-139).
    // Les restes aussi (D-141) : ils ne se rachètent pas, mais leur plat se montre.
    const baseProducts = matchProducts(draft, catalog)
      .filter((product) => product.role === "base")
      .slice(0, MAX_SUGGESTIONS);
    // Sa goutte d'assemblage suffit : une seconde « Steak » qui l'ajoute à la liste ne s'en distinguait pas
    // (checklist de la Phase 4). On l'ajoute à la liste depuis chez toi.
    const products = agentDrops(draft, items ?? [], catalog).filter(
      ({ product }) => !baseProducts.some((base) => base.key === product.key),
    );
    const bases = baseProducts.map((product) => {
      const label = product.short?.[locale] ?? product.name[locale];
      return {
        key: `${RECIPE_DROP}assembly:${product.key}`,
        label,
        color: product.color,
        listed: false,
        accessibilityLabel: t("a11y.drop.showRecipe", { label }),
      };
    });
    return [
      ...named.map(recipeDrop),
      ...bases,
      ...products.map(({ product, listed }) => {
        const label = product.short?.[locale] ?? product.name[locale];
        return {
          key: product.key,
          label,
          color: product.color,
          listed,
          accessibilityLabel: t(listed ? "a11y.drop.listed" : "a11y.drop.add", {
            label,
          }),
        };
      }),
      ...mentioned.map(recipeDrop),
    ].slice(0, MAX_SUGGESTIONS);
  }, [composing, draft, items, catalog, recipes, locale, t]);

  // De retour sur le plat : le portail se referme, les gestes reprennent.
  // En quittant le plat, l'heure revient tout de suite à maintenant (D-058).
  const { unlock } = controller;
  const { reset: resetHour } = scrub;
  useFocusEffect(
    useCallback(() => {
      unlock();
      return () => resetHour();
    }, [unlock, resetHour]),
  );

  // Des restes au plat (D-135) : une seule phrase, depuis quand ils sont au frigo.
  const leftoverBase = core ? leftoverDishOf(core.recipe.key, catalog) : null;
  const leftoverItem = leftoverBase
    ? (items ?? []).find(
        (i) =>
          i.catalogKey === leftoverBase.key &&
          i.state === "have" &&
          i.removedAt === undefined,
      )
    : undefined;
  // Une idée de l'agent, jamais cuisinée : le bandeau dit d'où vient le plat (D-142).
  const ideaFor =
    core?.recipe.ideaFor && core.recipe.lastCookedAt === undefined
      ? catalog.find((p) => p.key === core.recipe.ideaFor)
      : undefined;
  // La bulle des repas sous le noyau ; des restes d'une seule portion n'ont rien à régler (D-150).
  const mealsBubble =
    showMeals && !(leftoverItem && (leftoverItem.portions ?? 1) <= 1);
  const reason = !core
    ? ""
    : ideaFor
      ? t("dish.idea", { product: ideaFor.name[locale] })
      : leftoverItem
        ? leftoverSince(locale, leftoverItem, leftoverBase?.shelfLifeDays, now)
        : dishReason(locale, core, now, today, catalog);
  const whisper = ambientVoice(
    locale,
    dishWhisper(locale, recipes?.length ? deck.length : 0),
    serverStuck,
  );
  const weekday = t(`when.weekday.${today.getDay()}` as MessageKey)
    .slice(0, WEEKDAY_LETTERS)
    .toUpperCase();
  const time = clockText(daylight.hour);
  const home = useMemo(
    () => ({
      ...DESTINATIONS.fridge[daylight.theme],
      label: t("destination.fridge"),
    }),
    [daylight.theme, t],
  );
  const aura: readonly [string, string] = core
    ? [core.recipe.colors.aura, core.recipe.colors.aura2]
    : [th.aura, th.aura];

  return (
    <View
      style={[styles.root, { backgroundColor: th.band }]}
      onTouchStart={scrub.touch}
    >
      <GestureDetector gesture={controller.gesture}>
        <View style={StyleSheet.absoluteFill}>
          <DishCanvas
            controller={controller}
            seed={home}
            theme={daylight.theme}
            light={daylight.light}
            aura={aura}
            calm={calm}
            width={width}
            height={height}
            originY={originY}
            agentOpen={agent.session.mode !== "idle"}
            thinking={agent.session.mode === "thinking"}
            agentMatter={agentMatter}
            palette={palette}
          />
          <PortalFade portal={controller.portal}>
            {/* Les noms du plat se brunissent avec le reste quand l'agent est ouvert (D-093). */}
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: agent.session.mode === "idle" ? 1 : VEILED_TEXT,
                },
              ]}
              pointerEvents="none"
            >
              <DishLabels
                controller={controller}
                labels={scene.labels}
                // Sous la bulle des repas, l'accroche n'a plus la place : elle se masque (D-150).
                pitch={
                  core && !mealsBubble ? { key: core.recipe.key, reason } : null
                }
                pitchLines={pitchLines(frameHeight)}
                theme={daylight.theme}
                calm={calm}
                scale={scale}
                originY={originY}
              />
            </View>
          </PortalFade>
        </View>
      </GestureDetector>

      {core && mealsBubble && agent.session.mode === "idle" ? (
        <PortalFade portal={controller.portal}>
          <MealsBubble
            key={core.recipe.key}
            count={meals}
            max={leftoverItem ? (leftoverItem.portions ?? 1) : undefined}
            word={
              leftoverItem
                ? t(meals === 1 ? "end.word.one" : "end.word.many")
                : mealsWord(locale, meals, !!core.recipe.notADish)
            }
            ink={titleInk(core.recipe.colors)}
            aura={core.recipe.colors.aura}
            stops={bodyStops(core.recipe.colors)}
            frozen={false}
            calm={calm}
            scale={scale}
            originY={originY}
            onChange={(n) => {
              haptic("tick");
              // Pendant une séance, la bulle corrige ses repas : les quantités de la cuisine suivent (D-154).
              const current = cookSessionStore.get();
              if (current && current.dish.key === core.recipe.key)
                cookSessionStore.set(setMeals(current, n, Date.now()));
              else setMealsFor({ key: core.recipe.key, n });
            }}
            onRefuse={() => haptic("stop")}
            onTap={() => haptic("tap")}
            accessibilityLabel={
              mealsA11y(locale, meals, !!core.recipe.notADish, false).label
            }
            accessibilityValue={
              mealsA11y(locale, meals, !!core.recipe.notADish, false).value
            }
          />
        </PortalFade>
      ) : null}

      {cooking && timersShown && agent.session.mode === "idle" ? (
        <PortalFade portal={controller.portal}>
          <TimerBubbles
            bubbles={cooking.timers.filter(isActive).map((timer) => {
              const ringing = isRinging(timer, tick);
              const left = ringing
                ? t("cook.pillReady")
                : countdown(remainingSec(timer, tick));
              return {
                id: timer.id,
                tag: timer.tag,
                left,
                level: ringing ? 0 : levelOf(timer, tick),
                accessibilityLabel: t("a11y.cook.pill", {
                  text: t("cook.pill", { tag: timer.tag, left }),
                }),
              };
            })}
            liquid={bodyStops(cooking.dish.colors).map((stop) => stop.color)}
            aura={cooking.dish.colors.aura}
            jar={TIMER_BUBBLES.jar[daylight.theme]}
            ink={th.ink}
            shadow={th.textShadow}
            scale={scale}
            originY={originY}
            calm={calm}
            place="dish"
            onPress={(id) => {
              const step = cooking.timers.find(
                (timer) => timer.id === id,
              )?.step;
              haptic("take");
              router.push(
                step === null || step === undefined
                  ? "/cook"
                  : `/cook?step=${step}`,
              );
            }}
          />
        </PortalFade>
      ) : null}

      <PortalFade portal={controller.portal}>
        <Band
          theme={daylight.theme}
          scale={scale}
          top={originY}
          eyebrow={{ text: `${weekday}. ${time}`, page: 0, pages: 0 }}
          message={
            agentLine?.text ??
            (ringing.length
              ? t("cook.ready", { tags: ringing.map((r) => r.tag).join(", ") })
              : null) ??
            notice?.text ??
            (agent.session.mode === "idle" ? whisper : null)
          }
          emphasis={agentLine !== null || notice !== null || ringing.length > 0}
          error={agentLine?.error ?? false}
          offline={agent.online ? null : t("a11y.offline")}
        />
      </PortalFade>

      <HourScrubZone
        scrub={scrub}
        hour={daylight.hour}
        locale={locale}
        scale={scale}
        originY={originY}
      />

      <AgentLayer
        theme={daylight.theme}
        scale={scale}
        originY={originY}
        frameHeight={frameHeight}
        calm={calm}
        matter={agentMatter}
        state={layerState(agent.session, locale, nameOf, (pending) =>
          pending.kind === "product"
            ? {
                label: nameOf.product(pending.key),
                color:
                  catalog.find((p) => p.key === pending.key)?.color ??
                  th.agent.colors[1]!,
              }
            : {
                label: nameOf.recipe(pending.key),
                color:
                  recipes?.find((r) => r.key === pending.key)?.colors.aura ??
                  th.agent.colors[1]!,
              },
        )}
        suggestions={suggestions}
        labels={{
          placeholder: t("agent.placeholder"),
          input: t("a11y.agent.input"),
          undo: t("a11y.undoDrop"),
          answer: (option) => t("a11y.answerDrop", { option }),
          agent: agentA11y(locale).label,
          agentActions: agentA11y(locale).actions,
        }}
        onOpen={agent.open}
        onTapOutside={agent.tapOutside}
        onDraft={agent.setDraft}
        onSubmit={(text) => void agent.submit(text)}
        onPickSuggestion={(key) => {
          if (key.startsWith(RECIPE_DROP)) {
            showNamed(key.slice(RECIPE_DROP.length));
            return;
          }
          const product = catalog.find((p) => p.key === key);
          if (product) agent.pick(product);
        }}
        onAnswer={(option) => void agent.submit(option)}
        onYes={() => void agent.confirmYes()}
        onKeep={agent.keep}
        onDetails={agent.holdConfirm}
        onUndo={() => void agent.undo()}
        onTalk={agent.talk}
        onVoice={agent.voice}
      />

      {screenReader ? (
        <DishA11yLayer
          locale={locale}
          deck={deck}
          drops={drops}
          moods={moods}
          reason={reason}
          catalog={catalog}
          frameHeight={frameHeight}
          scale={scale}
          originY={originY}
          onEvent={(e) => onEvents([e])}
          cooking={!!cooking && cooking.dish.key === core?.recipe.key}
          onPush={controller.push}
          onAbsorb={controller.absorb}
          onSeed={controller.openSeed}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
