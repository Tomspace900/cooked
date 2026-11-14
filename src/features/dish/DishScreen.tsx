import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { newClientId, useItems, useItemWriter } from "@/data/items";
import { usePushedDishes, useRecipes } from "@/data/recipes";
import { useServerTrouble } from "@/data/serverTrouble";
import {
  DESTINATIONS,
  FONTS,
  FRAME,
  MOTION,
  THEMES,
  TYPE,
} from "@/design/tokens";
import { type HapticName, haptic } from "@/engine/haptics";
import type { DishEvent } from "@/engine/physics/dishStage";
import { useDishStage } from "@/engine/useDishStage";
import { ambientVoice } from "@/features/trouble/troubleMessages";
import type { MessageKey } from "@/i18n/translate";
import { useLocale } from "@/i18n/useLocale";
import { Band } from "@/ui/Band";
import { DishLabels } from "@/ui/DishLabels";
import { DishCanvas } from "@/ui/matter/DishCanvas";
import { useDaylight } from "@/ui/useDaylight";
import { useAccessibilityPreferences } from "@/ui/usePreferences";
import { DishA11yLayer } from "./DishA11yLayer";
import {
  type DishNotice,
  dishNoticeText,
  dishReason,
  dishWhisper,
  dropTap,
} from "./dishMessages";
import { dishScene } from "./dishScene";
import {
  arrangeDeck,
  dealDeck,
  hangingDrops,
  momentStamp,
  moodChoices,
  pushedNow,
  rankDishes,
  swapToVariant,
  variantOf,
  withCore,
  withPushed,
} from "./logic/deck";
import { useDemoRecipes } from "./useDemoRecipes";

const FRIDGE_SEED = { x: 347, y: 26, size: 13, hit: 56 } as const;
const HINT_FROM_BOTTOM = 40;
/** La consigne reste dans l'ovale du souffle. */
const HINT_SIDE = 48;
const WEEKDAY_LETTERS = 3;
const PAD = 2;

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
  const daylight = useDaylight(hour);
  const { calm, screenReader } = useAccessibilityPreferences();
  const serverStuck = useServerTrouble();
  const recipes = useRecipes();
  const items = useItems();
  const writer = useItemWriter();
  const [stored, savePushed] = usePushedDishes();
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<{ text: string; id: number } | null>(
    null,
  );
  useDemoRecipes(locale);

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

  const ranked = useMemo(
    () => rankDishes(recipes ?? [], items ?? [], now, daylight.moment),
    [recipes, items, now, daylight.moment],
  );
  const dealt = useMemo(() => dealDeck(ranked, pushed), [ranked, pushed]);
  const deck = useMemo(
    () => arrangeDeck(ranked, dealt.deck, chosen, pushed),
    [ranked, dealt, chosen, pushed],
  );
  const core = deck[0] ?? null;
  const drops = useMemo(
    () => (core ? hangingDrops(core, items ?? [], now) : []),
    [core, items, now],
  );
  const moods = useMemo(() => moodChoices(ranked, pushed), [ranked, pushed]);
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
      }),
    [locale, daylight.theme, deck, drops, moods, now, today, frameHeight],
  );

  // Un nouveau moment : les choix faits à la main ne valent plus.
  // biome-ignore lint/correctness/useExhaustiveDependencies: déclenché par le changement de moment seul.
  useEffect(() => setChosen(null), [daylight.moment]);

  const say = useCallback(
    (text: string) => setNotice({ text, id: Date.now() }),
    [],
  );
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
  const state = useRef({ deck, ranked, drops, moods, stored, stamp, chosen });
  state.current = { deck, ranked, drops, moods, stored, stamp, chosen };
  const shiverRef = useRef<() => void>(() => undefined);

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
            haptic("tick");
            return;
          case "coreTap":
            shiverRef.current();
            tell({ kind: "shiver" }, "tap");
            return;
          case "coreHold": {
            const fit = s.deck[0];
            const variant = fit ? variantOf(s.ranked, fit) : null;
            if (!variant) {
              shiverRef.current();
              tell({ kind: "noVariant" }, "stop");
              return;
            }
            setChosen(keysOf(swapToVariant(s.deck, variant)));
            tell({ kind: "variant", recipe: variant.recipe }, "mutate");
            return;
          }
          case "pushed":
            haptic("throw");
            savePushed(withPushed(s.stored, s.stamp, e.key));
            setChosen(s.chosen?.filter((key) => key !== e.key) ?? null);
            return;
          case "promote": {
            const fit = s.deck.find((f) => f.recipe.key === e.key);
            if (!fit) return;
            haptic("take");
            setChosen(keysOf(withCore(s.deck, fit)));
            return;
          }
          case "mood": {
            const choice = s.moods.find((m) => `mood:${m.mood}` === e.key);
            if (!choice) return;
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
            });
            haptic(write?.kind === "create" ? "confirm" : "tap");
            say(message);
            if (write?.kind === "create") writer.create(write.item);
            if (write?.kind === "update")
              writer.update(write.clientId, write.patch);
            return;
          }
          case "breath":
            tell({ kind: "breath" }, "tap");
            return;
        }
      });
    },
    [locale, say, savePushed, tell, writer],
  );

  const controller = useDishStage(scene.blobs, {
    calm,
    scale,
    originY,
    height: frameHeight,
    onEvents,
  });
  shiverRef.current = controller.shiver;

  const reason = core ? dishReason(locale, core, now, today) : "";
  const whisper = ambientVoice(
    locale,
    dishWhisper(locale, daylight.moment, recipes?.length ? deck.length : 0),
    serverStuck,
  );
  const clockDate = new Date(today);
  clockDate.setHours(
    Math.floor(daylight.hour),
    Math.round((daylight.hour % 1) * 60),
  );
  const weekday = t(`when.weekday.${clockDate.getDay()}` as MessageKey)
    .slice(0, WEEKDAY_LETTERS)
    .toUpperCase();
  const time = `${String(clockDate.getHours()).padStart(PAD, "0")}:${String(clockDate.getMinutes()).padStart(PAD, "0")}`;
  const fridge = DESTINATIONS.fridge[daylight.theme];
  const aura: readonly [string, string] = core
    ? [core.recipe.colors.aura, core.recipe.colors.aura2]
    : [th.aura, th.aura];

  return (
    <View style={[styles.root, { backgroundColor: th.band }]}>
      <GestureDetector gesture={controller.gesture}>
        <View style={StyleSheet.absoluteFill}>
          <DishCanvas
            controller={controller}
            theme={daylight.theme}
            light={daylight.light}
            aura={aura}
            calm={calm}
            width={width}
            height={height}
            originY={originY}
          />
          <DishLabels
            controller={controller}
            labels={scene.labels}
            pitch={
              core
                ? { key: core.recipe.key, hook: core.recipe.hook, reason }
                : null
            }
            theme={daylight.theme}
            calm={calm}
            scale={scale}
            originY={originY}
          />
        </View>
      </GestureDetector>

      <Band
        theme={daylight.theme}
        scale={scale}
        top={originY}
        eyebrow={{ text: `${weekday}. ${time}`, page: 0, pages: 0 }}
        message={notice?.text ?? whisper}
        emphasis={notice !== null}
      />

      {core ? (
        <Text
          pointerEvents="none"
          importantForAccessibility="no"
          style={[
            styles.hint,
            {
              bottom: HINT_FROM_BOTTOM * scale,
              left: HINT_SIDE * scale,
              right: HINT_SIDE * scale,
              fontSize: TYPE.hint * scale,
              color: th.breathInk,
            },
          ]}
        >
          {t("hint.dish")}
        </Text>
      ) : null}

      {/* Un vrai appui : le double toucher de TalkBack l'active aussi. Le point qui se tire arrive à l'étape 7. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("destination.goTo", {
          place: t("destination.fridge"),
        })}
        onPress={() => {
          haptic("tap");
          router.push("/fridge");
        }}
        style={{
          position: "absolute",
          left: (FRIDGE_SEED.x - FRIDGE_SEED.hit / 2) * scale,
          top: originY + (FRIDGE_SEED.y - FRIDGE_SEED.hit / 2) * scale,
          width: FRIDGE_SEED.hit * scale,
          height: FRIDGE_SEED.hit * scale,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: FRIDGE_SEED.size * scale,
            height: FRIDGE_SEED.size * scale,
            borderRadius: FRIDGE_SEED.size * scale,
            backgroundColor: fridge.color,
            boxShadow: `0 0 ${16 * scale}px ${6 * scale}px ${fridge.glow}`,
          }}
        />
        <Text
          style={{
            marginTop: 6 * scale,
            fontFamily: FONTS.ui,
            fontSize: TYPE.seedLabel * scale,
            color: th.sub,
          }}
        >
          {t("destination.fridge")}
        </Text>
      </Pressable>

      {screenReader ? (
        <DishA11yLayer
          locale={locale}
          deck={deck}
          drops={drops}
          moods={moods}
          reason={reason}
          frameHeight={frameHeight}
          scale={scale}
          originY={originY}
          onEvent={(e) => onEvents([e])}
          onPush={controller.push}
          onAbsorb={controller.absorb}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hint: {
    position: "absolute",
    left: 20,
    right: 20,
    textAlign: "center",
    fontFamily: FONTS.ui,
  },
});
