import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Keyboard,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Touched } from "@/data/agent";
import {
  type Item,
  type NewItem,
  newClientId,
  useDemo,
  useItems,
  useItemWriter,
} from "@/data/items";
import { useProducts, useSetPlace } from "@/data/products";
import { useRecipes } from "@/data/recipes";
import { useServerTrouble } from "@/data/serverTrouble";
import {
  AISLES,
  DESTINATIONS,
  FRAME,
  MOTION,
  PLACES,
  THEMES,
} from "@/design/tokens";
import { type HapticName, haptic } from "@/engine/haptics";
import type { Page } from "@/engine/physics/field";
import {
  type BubbleSnapshot,
  type FieldNotice,
  type IdleMode,
  useField,
} from "@/engine/useField";
import { agentA11y } from "@/features/agent/agentA11y";
import { quietAgent } from "@/features/agent/agentSession";
import {
  agentNames,
  layerState,
  useAgentLine,
} from "@/features/agent/agentView";
import { useAgent } from "@/features/agent/useAgent";
import {
  type AgentEntry,
  agentDrops,
  agentEntry,
  productEntry,
} from "@/features/fridge/logic/agentEntry";
import { buildDemoItems } from "@/features/fridge/logic/demoSeed";
import {
  itemNames,
  type Restore,
  toFieldItem,
  toldAtHome,
  writesFor,
} from "@/features/fridge/logic/fieldItems";
import { listedItemOf } from "@/features/fridge/logic/matcher";
import { homeTraits, movedItems } from "@/features/fridge/logic/places";
import { navSeedA11y } from "@/features/nav/navSeedA11y";
import { ambientVoice } from "@/features/trouble/troubleMessages";
import { useLocale } from "@/i18n/useLocale";
import { AgentLayer } from "@/ui/AgentLayer";
import { Band } from "@/ui/Band";
import { BenchPanel, type BenchVariant } from "@/ui/BenchPanel";
import {
  type A11yBubble,
  type A11yGroup,
  BubbleA11yLayer,
} from "@/ui/BubbleA11yLayer";
import { FieldCanvas } from "@/ui/matter/FieldCanvas";
import type { GooMode, MatterBench } from "@/ui/matter/glass";
import { useAgentMatter } from "@/ui/matter/useAgentMatter";
import { NavSeedTarget } from "@/ui/NavSeedTarget";
import { PortalFade } from "@/ui/PortalFade";
import { useDaylight } from "@/ui/useDaylight";
import { useAccessibilityPreferences } from "@/ui/usePreferences";
import { bubbleA11yActions } from "./fieldA11y";
import {
  a11yLabel,
  aisleName,
  fridgeWhisper,
  noticeText,
  placeName,
  whenLabels,
} from "./fieldMessages";

export type FridgeOptions = {
  /** Heure simulée (mode développeur), sinon l'heure réelle. */
  hour?: number;
  /** Boucles décoratives quand le champ est posé : selon le mouvement du téléphone (D-023), ou forcées pour mesurer. */
  idle: IdleMode;
  /** Flou d'arrière-plan du bandeau (Skia backdrop) : à mesurer pour la chauffe. */
  bandBlur: boolean;
  /** Gluant entre les bulles et sa résolution (demi par défaut ; `goo=full|quarter|0` pour comparer). */
  goo: GooMode;
  /** Une image sur `restEvery` dessinée quand le champ est posé (`rest=60` : 2). */
  restEvery: number;
  /** Banc de chauffe (`bench=1`) : panneau qui bascule les variantes du dessin en direct. */
  bench: boolean;
  /** Réglages du dessin (hors banc : noms, liquide opaque éclairci, contour qui s'efface ; `labels=0`, `lighten=25`, `rim=on`). */
  matter: MatterBench;
  page: Page;
};

const BAND_HEIGHT = 114;
/** Événements qui laissent une ombre à toucher pour annuler (5 s). */
const LEAVES_GHOST: FieldNotice["kind"][] = [
  "finished",
  "emptied",
  "bought",
  "removed",
];

/**
 * Une vibration par événement du champ (Thomas les veut généreuses). L'agent qui reçoit une bulle (`absorbed`)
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
  placed: "take",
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
  const [variant, setVariant] = useState<BenchVariant>({
    ...options.matter,
    goo: options.goo,
    restEvery: options.restEvery,
  });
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
  /** Les items ajoutés depuis l'ouverture de l'écran. */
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
  const setPlace = useSetPlace();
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
    quietAgent();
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
        // Le point du plat : les mêmes retours que celui de chez toi sur le plat (D-057).
        if (notice.kind === "seedLift") {
          haptic("lift");
          return;
        }
        if (notice.kind === "portal") {
          haptic("confirm");
          goBack();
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
        if (
          notice.kind === "placed" &&
          notice.place &&
          notice.bubble?.catalogKey
        )
          setPlace(notice.bubble.catalogKey, notice.place);
        const result = writesFor(
          notice,
          { locale, now: Date.now(), find, newId: newClientId, catalog },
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
    [locale, today, say, find, names, writer, goBack, catalog, setPlace],
  );

  const controller = useField(fieldItems, {
    page: options.page,
    calm,
    idle: options.idle,
    restEvery: variant.restEvery,
    trace: options.bench,
    scale,
    originY,
    height: fieldHeight,
    onEvents,
    onHoldStart: () => haptic("tick"),
    // Appelées plus tard, après le rendu : les fonctions ci-dessous sont alors définies.
    onAgentTap: () => agent.open(),
    onVoidTap: () => agent.tapOutside(),
    onLeave: goBack,
    onSnapshot: setSnapshot,
  });

  /** Ce qui est sur la liste pour les doublons : la liste à jour, plus les ajouts pas encore confirmés. */
  /** Les items que Convex a déjà rendus : un ajout confirmé ne compte plus que par la liste à jour. */
  const confirmed = useRef(new Set<string>());
  live.forEach((item) => {
    confirmed.current.add(item.clientId);
  });
  const listed = useMemo(() => {
    // Un ajout de l'écran ne compte que tant que Convex ne l'a pas confirmé : retiré ensuite (jeté, enlevé par
    // l'agent, annulé), il ne restait pas « déjà sur ta liste ».
    const pending = added.filter(
      (item) => !confirmed.current.has(item.clientId),
    );
    return [...live, ...pending];
  }, [live, added]);

  /** La bulle du champ d'un item : sa clé, ou celle de la bulle de rachat créée pour lui. */
  const bubbleKeyOf = useCallback((clientId: string) => {
    let key = clientId;
    aliases.current.forEach((target, alias) => {
      if (target === clientId) key = alias;
    });
    return key;
  }, []);

  /**
   * Remet un item tel qu'il était avant un ajout local (goutte de retour, D-082) : l'ajout est retiré, ou l'item
   * repasse sur la liste. La matière le montre comme une action de l'agent.
   */
  const restoreItem = useCallback(
    (before: Item | null, clientId: string) => {
      const now = Date.now();
      const current = known.current.get(clientId);
      if (!before) {
        writer.update(clientId, { removedAt: now });
        if (current)
          known.current.set(clientId, { ...current, removedAt: now });
        // Il quitte aussi les ajouts de l'écran : sinon il restait « déjà sur ta liste ».
        setAdded((prev) => prev.filter((item) => item.clientId !== clientId));
        controller.applyFromAgent(bubbleKeyOf(clientId), null);
        return;
      }
      writer.update(clientId, {
        state: before.state,
        quantity: before.quantity,
        expiresAt: before.expiresAt ?? null,
        why: before.why,
        source: before.source,
        removedAt: null,
      });
      known.current.set(clientId, before);
      controller.applyFromAgent(
        bubbleKeyOf(clientId),
        toFieldItem(before, now, catalog),
      );
    },
    [writer, controller, bubbleKeyOf, catalog],
  );

  /** Chez toi, l'agent dit « je l'ai » (D-069) : l'item naît chez toi, ou quitte la liste pour chez toi. */
  const addAtHome = useCallback(
    (entry: AgentEntry): (() => void) | null => {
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
        const before = known.current.get(onList.clientId) ?? onList;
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
        return () => restoreItem(before, stored.clientId);
      }
      if (write.kind !== "create") return null;
      const stored: Item = { ...write.item, updatedAt: 0 };
      known.current.set(stored.clientId, stored);
      writer.create(write.item);
      setAdded((prev) => [...prev, stored]);
      controller.fromAgent(toFieldItem(stored, now, catalog));
      say(
        entry.kind === "unknown"
          ? t("say.addedUnknownHome", { text: stored.text ?? "", place })
          : t("say.addedHome", { short: names.short(stored.clientId), place }),
      );
      return () => restoreItem(null, stored.clientId);
    },
    [
      listed,
      locale,
      catalog,
      writer,
      controller,
      bubbleKeyOf,
      say,
      t,
      names,
      restoreItem,
    ],
  );

  /** Au magasin, l'agent ajoute à la liste ; un produit déjà listé ne l'est pas deux fois. */
  const addEntry = useCallback(
    (entry: AgentEntry | null): (() => void) | null => {
      if (!entry) return null;
      if (page === 0) return addAtHome(entry);
      if (entry.kind === "duplicate") {
        haptic("stop");
        const product = catalog.find((p) => p.key === entry.typed.catalogKey);
        const short = product
          ? (product.short?.[locale] ?? product.name[locale])
          : (entry.typed.text ?? "");
        say(t("say.alreadyListed", { short }));
        return null;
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
      controller.fromAgent(toFieldItem(stored, Date.now(), catalog));
      haptic("confirm");
      say(
        entry.kind === "unknown"
          ? t("say.addedUnknown", { text: item.text ?? "" })
          : t("say.added", {
              short: names.short(item.clientId),
              aisle: aisleName(locale, item.aisle).toLowerCase(),
            }),
      );
      return () => restoreItem(null, item.clientId);
    },
    [
      names,
      locale,
      t,
      say,
      writer,
      controller,
      page,
      catalog,
      addAtHome,
      restoreItem,
    ],
  );

  const recipes = useRecipes();
  const nameOf = useMemo(
    () => agentNames(locale, catalog, recipes ?? []),
    [locale, catalog, recipes],
  );

  /** Les items que l'agent a touchés : la matière montre ce qui change (D-080). */
  const showItems = useCallback(
    (touched: Touched[]) => {
      const now = Date.now();
      touched.forEach(({ clientId, item }) => {
        if (item) known.current.set(clientId, item);
        controller.applyFromAgent(
          bubbleKeyOf(clientId),
          item ? toFieldItem(item, now, catalog) : null,
        );
      });
      // Un item né de l'agent entre dans les noms et la palette du champ : sans cela, sa bulle restait sans nom.
      const born = touched.flatMap(({ item }) =>
        item && !items.some((i) => i.clientId === item.clientId) ? [item] : [],
      );
      if (born.length)
        setAdded((prev) => [
          ...prev.filter((i) => !born.some((b) => b.clientId === i.clientId)),
          ...born,
        ]);
    },
    [controller, bubbleKeyOf, catalog, items],
  );

  // Un produit qui change d'endroit : ses bulles rejoignent leur nouveau tas, sans attendre la réouverture.
  const shownCatalog = useRef(startCatalog);
  useEffect(() => {
    const before = shownCatalog.current;
    shownCatalog.current = catalog;
    const now = Date.now();
    movedItems([...live, ...added], before, catalog).forEach((item) => {
      controller.applyFromAgent(
        bubbleKeyOf(item.clientId),
        toFieldItem(known.current.get(item.clientId) ?? item, now, catalog),
      );
    });
  }, [catalog, live, added, controller, bubbleKeyOf]);

  const agent = useAgent({
    locale,
    screen: page === 0 ? "home" : "store",
    centerRecipe: null,
    names: nameOf,
    home: (key) =>
      homeTraits({ catalogKey: key, aisle: "grocery" }, catalog).place,
    addLocal: (product) => addEntry(productEntry(product, listed)),
    showItems,
    // Le produit qu'on garde se voit s'il a une bulle sur la page affichée (D-094).
    visible: (pending) =>
      pending.kind === "product" &&
      live.some(
        (item) =>
          item.catalogKey === pending.key &&
          (item.state === "have" ? 0 : 1) === page,
      ),
  });
  const agentLine = useAgentLine(agent.session);
  const agentMatter = useAgentMatter();
  const composing = agent.session.mode === "composing";
  const query = agent.session.draft;

  // L'agent se gonfle tant qu'il est ouvert : saisie, réflexion, question, confirmation.
  const agentOpen = agent.session.mode !== "idle";
  useEffect(() => {
    controller.setAgentOpen(agentOpen);
  }, [agentOpen, controller]);
  // Une recette écrite ou corrigée par l'agent : le portail part du point et ramène au plat (D-085, D-096).
  const showRecipe = agent.session.showRecipe;
  const { openSeed } = controller;
  useEffect(() => {
    if (showRecipe) openSeed();
  }, [showRecipe, openSeed]);
  const agentListening =
    agent.session.mode === "listening" || agent.session.mode === "handsFree";
  useEffect(() => {
    controller.setAgentListening(agentListening);
  }, [agentListening, controller]);
  const agentThinking = agent.session.mode === "thinking";
  useEffect(() => {
    controller.setAgentThinking(agentThinking);
  }, [agentThinking, controller]);

  const drops = useMemo(
    () =>
      composing
        ? agentDrops(query, listed, catalog).map(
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

  // Le retour système Android fait la même chose que glisser vers le bas. De retour ici, le portail est refermé.
  const { unlock } = controller;
  useFocusEffect(
    useCallback(() => {
      leaving.current = false;
      unlock();
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        leave();
        return true;
      });
      return () => sub.remove();
    }, [leave, unlock]),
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
      when: whenLabels(locale, today),
      inDays: t("when.inDays"),
    };
  }, [locale, t, today, items, added, names, catalog]);

  const seed = useMemo(
    () => ({ ...DESTINATIONS.dish, label: t("destination.dish") }),
    [t],
  );

  // Avant que le champ ne se pose, la voix parle d'après les données ; la couche TalkBack attend les positions.
  // Au magasin, le bandeau se tait : les bulles disent déjà ce qu'il reste à prendre.
  const shown = snapshot ?? initialSnapshot;
  const onPage = shown.filter((b) => (b.state === "have" ? 0 : 1) === page);
  const whisper = ambientVoice(
    locale,
    page === 0 ? fridgeWhisper(locale, shown, today, names) : null,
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
            goo={variant.goo}
            bench={variant}
            draws={options.bench ? controller.draws : undefined}
            agentMatter={agentMatter}
            seed={seed}
            palette={palette}
          />
        </View>
      </GestureDetector>

      <PortalFade portal={controller.portal}>
        <Band
          theme={daylight.theme}
          scale={scale}
          top={originY}
          eyebrow={{
            text: t(page === 0 ? "fridge.eyebrow" : "store.eyebrow"),
            page,
            pages: 2,
          }}
          message={
            agentLine?.text ??
            toast ??
            (agent.session.mode === "idle" ? whisper : null)
          }
          emphasis={agentLine !== null || toast !== null}
          error={agentLine?.error ?? false}
          offline={agent.online ? null : t("a11y.offline")}
        />
      </PortalFade>

      <AgentLayer
        theme={daylight.theme}
        scale={scale}
        originY={originY}
        frameHeight={fieldHeight}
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
        suggestions={drops}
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
        <NavSeedTarget
          element={navSeedA11y(locale, "dish")}
          scale={scale}
          originY={originY}
          onOpen={controller.openSeed}
        />
      ) : null}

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
              key: "agent",
              label: t("a11y.agent.open"),
              onPress: agent.open,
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
      {options.bench ? (
        <BenchPanel
          variant={variant}
          onChange={setVariant}
          frame={controller.frame}
          draws={controller.draws}
          resting={controller.resting}
          blocker={controller.blocker}
          energy={controller.energy}
          theme={daylight.theme}
          top={originY + BAND_HEIGHT * scale}
          t={t}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
