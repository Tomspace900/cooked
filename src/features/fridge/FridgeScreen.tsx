import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  type Item,
  type NewItem,
  newClientId,
  useDemo,
  useItems,
  useItemWriter,
} from "@/data/items";
import { useProducts } from "@/data/products";
import { useServerTrouble } from "@/data/serverTrouble";
import {
  AISLES,
  DESTINATIONS,
  FONTS,
  FRAME,
  MOTION,
  PLACES,
  THEMES,
  TYPE,
} from "@/design/tokens";
import { type HapticName, haptic } from "@/engine/haptics";
import type { Page } from "@/engine/physics/field";
import {
  type BubbleSnapshot,
  type FieldNotice,
  type IdleMode,
  useField,
} from "@/engine/useField";
import {
  type BreathEntry,
  breathDrops,
  breathEntry,
  productEntry,
} from "@/features/fridge/logic/breathEntry";
import { buildDemoItems } from "@/features/fridge/logic/demoSeed";
import {
  itemNames,
  type Restore,
  toFieldItem,
  toldAtHome,
  writesFor,
} from "@/features/fridge/logic/fieldItems";
import { listedItemOf } from "@/features/fridge/logic/matcher";
import { homeTraits } from "@/features/fridge/logic/places";
import { ambientVoice } from "@/features/trouble/troubleMessages";
import { useLocale } from "@/i18n/useLocale";
import { Band } from "@/ui/Band";
import { BreathDrops } from "@/ui/BreathDrops";
import { BreathInput } from "@/ui/BreathInput";
import {
  type A11yBubble,
  type A11yGroup,
  BubbleA11yLayer,
} from "@/ui/BubbleA11yLayer";
import { FieldCanvas } from "@/ui/matter/FieldCanvas";
import { useDaylight } from "@/ui/useDaylight";
import { useAccessibilityPreferences } from "@/ui/usePreferences";
import { Veil } from "@/ui/Veil";
import { bubbleA11yActions } from "./fieldA11y";
import {
  a11yLabel,
  aisleName,
  fridgeWhisper,
  noticeText,
  placeName,
  storeWhisper,
  whenLabels,
} from "./fieldMessages";

export type FridgeOptions = {
  /** Heure simulée (mode développeur), sinon l'heure réelle. */
  hour?: number;
  /** Boucles décoratives quand le champ est posé : selon le mouvement du téléphone (D-023), ou forcées pour mesurer. */
  idle: IdleMode;
  /** Flou d'arrière-plan du bandeau (Skia backdrop) : à mesurer pour la chauffe. */
  bandBlur: boolean;
  /** Gluant entre les bulles (actif par défaut ; `goo=0` pour comparer). */
  goo: boolean;
  page: Page;
};

const BAND_HEIGHT = 114;
const HINT_FROM_BOTTOM = 128;
const DISH_SEED = { x: 292, y: 26 } as const;
const SEED_HIT = 56;
/** Événements qui laissent une ombre à toucher pour annuler (5 s). */
const LEAVES_GHOST: FieldNotice["kind"][] = [
  "finished",
  "emptied",
  "bought",
  "removed",
];

/**
 * Une vibration par événement du champ (Thomas les veut généreuses). Le souffle qui reçoit une bulle (`absorbed`)
 * vibre pour toute l'action : « fini » et « acheté » qui suivent dans la même image n'en ajoutent pas.
 */
const HAPTIC_OF: Partial<Record<FieldNotice["kind"], HapticName>> = {
  lifted: "lift",
  near: "near",
  absorbed: "absorb",
  thrown: "throw",
  taken: "take",
  untaken: "tap",
  rebuy: "confirm",
  revived: "confirm",
  recat: "take",
  alreadyListed: "stop",
};

/**
 * Chez toi (D-069) et au magasin, lus depuis Convex. Sur `dev`, un compte vide reçoit la démo, écrite dans la
 * langue du téléphone (D-033, D-034) : les 40 bulles de l'écran de mesure de la Phase 0 ; cet écran reste celui de
 * la mesure de la chauffe.
 *
 * Exception d'architecture : le champ est construit une fois, sur la première liste reçue. Ensuite, c'est lui
 * qui fait foi pour l'animation, et chaque geste écrit sa mutation ; Convex ne fait que confirmer.
 */
export function FridgeScreen({ options }: { options: FridgeOptions }) {
  const { locale } = useLocale();
  const items = useItems();
  const demo = useDemo();
  const serverStuck = useServerTrouble();
  const [initial, setInitial] = useState<Item[] | null>(null);
  const demoAsked = useRef(false);

  useEffect(() => {
    if (initial) return;
    // Un serveur qui coince ne laisse pas l'écran vide : le champ part de ce que le téléphone a gardé.
    if (serverStuck) {
      setInitial(items ?? []);
      return;
    }
    if (!items) return;
    if (items.length > 0 || demo.available === false) {
      setInitial(items);
      return;
    }
    if (demo.available && !demoAsked.current) {
      demoAsked.current = true;
      demo.play(buildDemoItems(locale, Date.now(), newClientId));
    }
  }, [initial, items, demo, locale, serverStuck]);

  if (!initial) return <View style={styles.root} />;
  return (
    <FieldScreen options={options} items={initial} live={items ?? initial} />
  );
}

function FieldScreen({
  options,
  items,
  live,
}: {
  options: FridgeOptions;
  /** La liste qui a construit le champ. */
  items: Item[];
  /** La liste à jour, pour nommer les bulles et savoir ce que l'ombre doit remettre. */
  live: Item[];
}) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const catalog = useProducts();
  /**
   * Le catalogue à l'ouverture : l'endroit et la taille des bulles du champ en viennent. Le champ est construit une
   * fois ; une synchronisation du catalogue ne doit pas le reconstruire (un produit corrigé se voit à la réouverture).
   */
  const [startCatalog] = useState(catalog);
  const serverStuck = useServerTrouble();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const daylight = useDaylight(options.hour);
  const { calm, screenReader } = useAccessibilityPreferences();
  const th = THEMES[daylight.theme];
  const scale = width / FRAME.width;
  const originY = insets.top;
  const fieldHeight = height / scale - originY / scale;
  const today = useMemo(() => new Date(), []);

  const [page, setPage] = useState<Page>(options.page);
  const [snapshot, setSnapshot] = useState<BubbleSnapshot[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Produit dont l'ombre est encore là : TalkBack propose alors « Annuler ». */
  const [ghostKey, setGhostKey] = useState<string | null>(null);
  const ghostTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaving = useRef(false);

  // Tout item vu reste connu (un item enlevé sort de la liste mais son ombre peut le faire revenir).
  const known = useRef(new Map<string, Item>());
  live.forEach((item) => {
    known.current.set(item.clientId, item);
  });
  /** Bulles de rachat créées par le champ → l'item créé pour elles. */
  const aliases = useRef(new Map<string, string>());
  const ghostRestore = useRef<Restore | null>(null);
  /** Saisie au souffle ouverte, ce qui est tapé, et les items ajoutés depuis l'ouverture de l'écran. */
  const [composing, setComposing] = useState(false);
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<Item[]>([]);
  const find = useCallback(
    (key: string) => known.current.get(aliases.current.get(key) ?? key),
    [],
  );
  const names = useMemo(
    () => itemNames(find, locale, catalog),
    [find, locale, catalog],
  );
  const writer = useItemWriter();
  const fieldItems = useMemo(() => {
    const now = Date.now();
    return items.map((item) => toFieldItem(item, now, startCatalog));
  }, [items, startCatalog]);
  const palette = useMemo(
    () => [...items, ...added].map((item) => item.color),
    [items, added],
  );
  const initialSnapshot = useMemo<BubbleSnapshot[]>(
    () =>
      fieldItems.map((item, index) => ({ ...item, index, x: 0, y: 0, r: 0 })),
    [fieldItems],
  );

  const say = useCallback((text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), MOTION.dur.toast);
  }, []);

  const goBack = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    setTimeout(
      () => (router.canGoBack() ? router.back() : router.replace("/")),
      MOTION.dur.navigateAfter,
    );
  }, [router]);

  const onEvents = useCallback(
    (notices: FieldNotice[], current: Page) => {
      setPage(current);
      const absorbed = notices.some((n) => n.kind === "absorbed");
      notices.forEach((notice) => {
        if (notice.kind === "page") {
          haptic("tap");
          return;
        }
        if (!(absorbed && LEAVES_GHOST.includes(notice.kind)))
          haptic(HAPTIC_OF[notice.kind] ?? "tap");
        if (LEAVES_GHOST.includes(notice.kind) && notice.bubble) {
          if (ghostTimer.current) clearTimeout(ghostTimer.current);
          setGhostKey(notice.bubble.key);
          ghostTimer.current = setTimeout(
            () => setGhostKey(null),
            MOTION.dur.ghost,
          );
        }
        if (notice.kind === "revived") setGhostKey(null);
        const result = writesFor(
          notice,
          { locale, now: Date.now(), find, newId: newClientId },
          ghostRestore.current,
        );
        result.writes.forEach((w) => {
          if (w.kind === "create") {
            known.current.set(w.item.clientId, { ...w.item, updatedAt: 0 });
            writer.create(w.item);
          } else writer.update(w.clientId, w.patch);
        });
        if (result.alias)
          aliases.current.set(result.alias.key, result.alias.clientId);
        if (result.restore) ghostRestore.current = result.restore;
        if (notice.kind === "revived") ghostRestore.current = null;
        const text = noticeText(locale, notice, today, names);
        if (text) say(text);
      });
    },
    [locale, today, say, find, names, writer],
  );

  const controller = useField(fieldItems, {
    page: options.page,
    calm,
    idle: options.idle,
    scale,
    originY,
    height: fieldHeight,
    onEvents,
    onHoldStart: () => haptic("tick"),
    // Appelées plus tard, après le rendu : les fonctions ci-dessous sont alors définies.
    onBreathTap: () => openComposer(),
    onVoidTap: () => closeComposer(),
    onLeave: goBack,
    onSnapshot: setSnapshot,
  });

  const openComposer = useCallback(() => {
    if (composing) return;
    haptic("tap");
    setToast(null);
    setComposing(true);
    controller.setBreathOpen(true);
  }, [composing, controller]);

  const closeComposer = useCallback(() => {
    if (!composing) return;
    Keyboard.dismiss();
    setComposing(false);
    setQuery("");
    controller.setBreathOpen(false);
  }, [composing, controller]);

  // Clavier rangé (retour Android, geste) : le souffle se referme aussi.
  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidHide", closeComposer);
    return () => sub.remove();
  }, [closeComposer]);

  /** Ce qui est sur la liste pour les doublons : la liste à jour, plus les ajouts pas encore confirmés. */
  const listed = useMemo(() => {
    const ids = new Set(live.map((item) => item.clientId));
    return [...live, ...added.filter((item) => !ids.has(item.clientId))];
  }, [live, added]);

  /** La bulle du champ d'un item : sa clé, ou celle de la bulle de rachat créée pour lui. */
  const bubbleKeyOf = useCallback((clientId: string) => {
    let key = clientId;
    aliases.current.forEach((target, alias) => {
      if (target === clientId) key = alias;
    });
    return key;
  }, []);

  /** Chez toi, le souffle dit « je l'ai » (D-069) : l'item naît chez toi, ou quitte la liste pour chez toi. */
  const addAtHome = useCallback(
    (entry: BreathEntry) => {
      const now = Date.now();
      const onList = listedItemOf(listed, entry.typed);
      const write = toldAtHome(entry.typed, onList, {
        locale,
        now,
        newId: newClientId,
      });
      const place = placeName(
        locale,
        homeTraits(entry.typed, catalog).place,
      ).toLowerCase();
      haptic("confirm");
      if (write.kind === "update" && onList) {
        writer.update(write.clientId, write.patch);
        const stored: Item = {
          ...onList,
          ...write.patch,
          state: "have",
          expiresAt: write.patch.expiresAt ?? undefined,
          removedAt: undefined,
        };
        known.current.set(stored.clientId, stored);
        controller.bringHome(
          bubbleKeyOf(stored.clientId),
          toFieldItem(stored, now, catalog),
        );
        say(
          t("say.addedFromList", {
            short: names.short(stored.clientId),
            place,
          }),
        );
        return;
      }
      if (write.kind !== "create") return;
      const stored: Item = { ...write.item, updatedAt: 0 };
      known.current.set(stored.clientId, stored);
      writer.create(write.item);
      setAdded((prev) => [...prev, stored]);
      controller.breatheOut(toFieldItem(stored, now, catalog));
      say(
        entry.kind === "unknown"
          ? t("say.addedUnknownHome", { text: stored.text ?? "", place })
          : t("say.addedHome", { short: names.short(stored.clientId), place }),
      );
    },
    [listed, locale, catalog, writer, controller, bubbleKeyOf, say, t, names],
  );

  /** Au magasin, le souffle ajoute à la liste ; un produit déjà listé ne l'est pas deux fois. */
  const addEntry = useCallback(
    (entry: BreathEntry | null) => {
      if (!entry) return;
      if (page === 0) {
        addAtHome(entry);
        return;
      }
      if (entry.kind === "duplicate") {
        haptic("stop");
        const product = catalog.find((p) => p.key === entry.typed.catalogKey);
        const short = product
          ? (product.short?.[locale] ?? product.name[locale])
          : (entry.typed.text ?? "");
        say(t("say.alreadyListed", { short }));
        return;
      }
      const item: NewItem = {
        clientId: newClientId(),
        catalogKey: entry.typed.catalogKey,
        text: entry.typed.text,
        aisle: entry.typed.aisle,
        state: "buy",
        color: entry.typed.color,
        quantity: 0,
        isReserve: entry.typed.isReserve,
        why: t("why.typed"),
        source: "told",
      };
      const stored: Item = { ...item, updatedAt: 0 };
      known.current.set(item.clientId, stored);
      writer.create(item);
      setAdded((prev) => [...prev, stored]);
      controller.breatheOut(toFieldItem(stored, Date.now(), catalog));
      haptic("confirm");
      say(
        entry.kind === "unknown"
          ? t("say.addedUnknown", { text: item.text ?? "" })
          : t("say.added", {
              short: names.short(item.clientId),
              aisle: aisleName(locale, item.aisle).toLowerCase(),
            }),
      );
    },
    [names, locale, t, say, writer, controller, page, catalog, addAtHome],
  );

  const drops = useMemo(
    () =>
      composing
        ? breathDrops(query, listed, catalog).map(
            ({ product, listed: onList }) => {
              const label = product.short?.[locale] ?? product.name[locale];
              return {
                key: product.key,
                label,
                color: product.color,
                listed: onList,
                accessibilityLabel: t(
                  page === 0
                    ? onList
                      ? "a11y.drop.fromList"
                      : "a11y.drop.addHome"
                    : onList
                      ? "a11y.drop.listed"
                      : "a11y.drop.add",
                  { label },
                ),
              };
            },
          )
        : [],
    [composing, query, listed, catalog, locale, t, page],
  );

  const leave = useCallback(() => {
    controller.leave();
    goBack();
  }, [controller, goBack]);

  // Le retour système Android fait la même chose que glisser vers le bas.
  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        leave();
        return true;
      });
      return () => sub.remove();
    }, [leave]),
  );

  const switchPage = useCallback(
    (next: Page) => {
      setPage(next);
      controller.setPage(next);
    },
    [controller],
  );

  const texts = useMemo(() => {
    const labels: Record<string, string> = {};
    /** Les placards, qui ont aussi un nom en petit pour leur petite bulle chez toi (D-069). */
    const stapleLabels: Record<string, string> = {};
    [...items, ...added].forEach((item) => {
      labels[item.clientId] = names.short(item.clientId);
      if (homeTraits(item, catalog).staple)
        stapleLabels[item.clientId] = labels[item.clientId]!;
    });
    const pools: Record<string, string> = {};
    PLACES.forEach((p) => {
      pools[`home.${p.id}`] = placeName(locale, p.id);
    });
    AISLES.forEach((a) => {
      pools[`store.${a.id}`] = aisleName(locale, a.id);
    });
    return {
      labels,
      stapleLabels,
      pools,
      toTake: t("pool.toTake"),
      allTaken: t("pool.allTaken"),
      when: whenLabels(locale, today),
      inDays: t("when.inDays"),
    };
  }, [locale, t, today, items, added, names, catalog]);

  const seeds = useMemo(
    () => [
      {
        x: DISH_SEED.x,
        y: DISH_SEED.y,
        color: DESTINATIONS.dish.color,
        glow: DESTINATIONS.dish.glow,
        label: t("destination.dish"),
      },
    ],
    [t],
  );

  // Avant que le champ ne se pose, la voix parle d'après les données ; la couche TalkBack attend les positions.
  const shown = snapshot ?? initialSnapshot;
  const onPage = shown.filter((b) => (b.state === "have" ? 0 : 1) === page);
  const whisper = ambientVoice(
    locale,
    page === 0
      ? fridgeWhisper(locale, shown, today, names)
      : storeWhisper(locale, onPage),
    serverStuck,
  );

  const a11yBubbles = useMemo<A11yBubble[]>(() => {
    if (!screenReader) return [];
    return onPage.map((b) => {
      const bubblePage: Page = b.state === "have" ? 0 : 1;
      return {
        ...b,
        x: b.x - bubblePage * FRAME.width,
        label: a11yLabel(locale, b, today, names),
        actions: bubbleA11yActions(locale, b),
      };
    });
  }, [screenReader, onPage, locale, today, names]);

  // Un groupe par tas : chez toi par endroit (D-069), au magasin dans l'ordre des rayons (D-030).
  const a11yGroups = useMemo<A11yGroup[]>(() => {
    const groups =
      page === 0
        ? PLACES.map((p) => ({
            key: p.id,
            name: placeName(locale, p.id),
            bubbles: a11yBubbles.filter((b) => b.place === p.id),
          }))
        : AISLES.map((a) => ({
            key: a.id,
            name: aisleName(locale, a.id),
            bubbles: a11yBubbles.filter((b) => b.aisle === a.id),
          }));
    return groups.flatMap(({ key, name, bubbles }) => {
      if (!bubbles.length) return [];
      const toTake = bubbles.filter((b) => b.state === "buy").length;
      const count =
        page === 0
          ? String(bubbles.length)
          : toTake
            ? t("pool.toTake", { count: toTake })
            : t("pool.allTaken");
      return [{ key, header: `${name}, ${count}`, bubbles }];
    });
  }, [a11yBubbles, locale, page, t]);

  return (
    <View style={[styles.root, { backgroundColor: th.band }]}>
      <GestureDetector gesture={controller.gesture}>
        <View style={StyleSheet.absoluteFill}>
          <FieldCanvas
            controller={controller}
            texts={texts}
            theme={daylight.theme}
            light={daylight.light}
            calm={calm}
            width={width}
            height={height}
            originY={originY}
            bandHeight={BAND_HEIGHT}
            bandBlur={options.bandBlur}
            goo={options.goo}
            seeds={seeds}
            palette={palette}
          />
        </View>
      </GestureDetector>

      {composing ? (
        <Veil theme={daylight.theme} onPress={closeComposer} />
      ) : null}

      <Band
        theme={daylight.theme}
        scale={scale}
        top={originY}
        eyebrow={{
          text: t(page === 0 ? "fridge.eyebrow" : "store.eyebrow"),
          page,
          pages: 2,
        }}
        message={toast ?? (composing ? t("compose.ask") : whisper)}
        emphasis={toast !== null}
      />

      {composing ? (
        <BreathInput
          theme={daylight.theme}
          scale={scale}
          centered
          placeholder={t("compose.placeholder")}
          accessibilityLabel={t(
            page === 0 ? "a11y.compose.inputHome" : "a11y.compose.input",
          )}
          value={query}
          onChangeText={setQuery}
          onSubmit={(text) => addEntry(breathEntry(text, listed, catalog))}
          above={
            <BreathDrops
              theme={daylight.theme}
              scale={scale}
              drops={drops}
              onPick={(key) => {
                const product = catalog.find((p) => p.key === key);
                if (product) addEntry(productEntry(product, listed));
                setQuery("");
              }}
            />
          }
        />
      ) : null}

      <Text
        pointerEvents="none"
        importantForAccessibility="no"
        style={[
          styles.hint,
          {
            bottom: HINT_FROM_BOTTOM * scale,
            fontSize: TYPE.hint * scale,
            color: th.sub,
            opacity: composing ? 0 : 1,
          },
        ]}
      >
        {t(page === 0 ? "hint.fridge" : "hint.store")}
      </Text>

      {/* Un vrai appui (pas onTouchEnd) : le double toucher de TalkBack l'active aussi. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("a11y.back")}
        onPress={leave}
        style={{
          position: "absolute",
          left: (DISH_SEED.x - SEED_HIT / 2) * scale,
          top: originY + (DISH_SEED.y - SEED_HIT / 2) * scale,
          width: SEED_HIT * scale,
          height: SEED_HIT * scale,
        }}
      />

      {screenReader && snapshot ? (
        <BubbleA11yLayer
          groups={a11yGroups}
          scale={scale}
          originY={originY}
          onAction={controller.act}
          extras={[
            {
              key: "page",
              label: t(page === 0 ? "a11y.toStore" : "a11y.toFridge"),
              onPress: () => switchPage(page === 0 ? 1 : 0),
            },
            {
              key: "breath",
              label: t(
                page === 0 ? "a11y.breath.writeHome" : "a11y.breath.write",
              ),
              onPress: openComposer,
            },
            ...(ghostKey
              ? [
                  {
                    key: "ghost",
                    label: t("a11y.ghost", {
                      short: names.short(ghostKey),
                    }),
                    onPress: controller.revive,
                  },
                ]
              : []),
          ]}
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
