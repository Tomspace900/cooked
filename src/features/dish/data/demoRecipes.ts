import type { RecipeInput } from "@/data/recipes";
import type { Locale } from "@/i18n/translate";

/** Un texte de recette de démo, écrit dans les deux langues : la démo se joue dans celle du téléphone (D-053). */
type Both<T> = Record<Locale, T>;

type DemoRecipe = Omit<
  RecipeInput,
  "locale" | "title" | "short" | "hook" | "steps"
> & {
  title: Both<string>;
  short: Both<string>;
  hook: Both<string>;
  steps: (Omit<
    RecipeInput["steps"][number],
    "text" | "lane" | "heat" | "timerTag" | "ingredients"
  > & {
    text: Both<string>;
    lane: Both<string>;
    heat: Both<string>;
    timerTag: Both<string>;
    ingredients: Both<string[]>;
  })[];
};

/**
 * Les 14 recettes du seed (handoff/data/seed.json), données de test de la démo du `dev` (D-054) : clés anglaises,
 * accroches toujours vraies (D-055), dégradés du noyau en arrêts, `moments` tirés de `deckByMoment`, humeurs
 * choisies par l'agent (D-051), ingrédients principaux nommés par leur clé du catalogue (D-048). Le français vient
 * du seed ; l'anglais est une traduction de l'agent.
 */
const DEMO_RECIPES: readonly DemoRecipe[] = [
  {
    key: "honeySoyChicken",
    variantKey: "coconutCurryChicken",
    title: {
      fr: "Poulet croustillant miel-soja-ail",
      en: "Crispy honey-soy-garlic chicken",
    },
    short: { fr: "Poulet miel-soja", en: "Honey-soy chicken" },
    hook: {
      fr: "Riz au rice cooker, une seule poêle.",
      en: "Rice in the rice cooker, just one pan.",
    },
    moments: ["morning", "dusk", "evening"],
    moods: ["indulgent"],
    uses: ["chicken", "rice"],
    colors: {
      aura: "#FF8A1F",
      aura2: "#C2410C",
      ink: "#2A1205",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFF4D2", at: 0.0 },
            { color: "#FFC24F", at: 0.34 },
            { color: "#F27D1C", at: 0.7 },
            { color: "#B9470B", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 1200,
        plannedStartSec: 0,
        workSec: 60,
        visual: "cooker",
        text: {
          fr: "Riz rincé dans le rice cooker, 1 volume, 1,2 d’eau. Lance-le.",
          en: "Rinsed rice in the rice cooker, 1 part rice, 1.2 parts water. Start it.",
        },
        lane: { fr: "rice cooker", en: "rice cooker" },
        heat: { fr: "cuisson auto", en: "auto cook" },
        timerTag: { fr: "riz", en: "rice" },
        ingredients: {
          fr: ["riz · 150 g", "eau · 180 ml", "sel"],
          en: ["rice · 150 g", "water · 180 ml", "salt"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 60,
        workSec: 240,
        visual: "board",
        text: {
          fr: "Pendant ce temps : poulet en dés, fécule, sel. Mélange miel, soja, ail râpé.",
          en: "Meanwhile: dice the chicken, add starch and salt. Mix honey, soy and grated garlic.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: {
          fr: [
            "poulet · 2 blancs",
            "fécule · 1 c.",
            "miel · 2 c.",
            "soja · 3 c.",
            "ail · 1 gousse",
          ],
          en: [
            "chicken · 2 breasts",
            "cornstarch · 1 tbsp",
            "honey · 2 tbsp",
            "soy · 3 tbsp",
            "garlic · 1 clove",
          ],
        },
      },
      {
        timerSec: 480,
        plannedStartSec: 300,
        workSec: 60,
        visual: "pan",
        text: {
          fr: "Poêle bien chaude : poulet doré sur toutes les faces.",
          en: "Very hot pan: brown the chicken on every side.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "poulet", en: "chicken" },
        ingredients: {
          fr: ["poulet enrobé", "huile"],
          en: ["coated chicken", "oil"],
        },
      },
      {
        timerSec: 180,
        plannedStartSec: 780,
        workSec: 30,
        visual: "pan",
        text: {
          fr: "Verse la sauce : elle caramélise et laque le poulet.",
          en: "Pour in the sauce: it caramelizes and glazes the chicken.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu moyen", en: "medium heat" },
        timerTag: { fr: "laque", en: "glaze" },
        ingredients: { fr: ["sauce miel-soja"], en: ["honey-soy sauce"] },
      },
      {
        timerSec: 0,
        plannedStartSec: 1200,
        workSec: 10,
        visual: "cooker",
        text: {
          fr: "Le rice cooker passe en maintien au chaud : rien à faire.",
          en: "The rice cooker switches to keep warm: nothing to do.",
        },
        lane: { fr: "rice cooker", en: "rice cooker" },
        heat: { fr: "maintien au chaud", en: "keep warm" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: [], en: [] },
      },
      {
        timerSec: 0,
        plannedStartSec: 1210,
        workSec: 60,
        visual: "plate",
        text: {
          fr: "Sur le riz, nappe du jus collant de la poêle.",
          en: "Over the rice, spoon the sticky juices from the pan.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: {
          fr: ["riz", "poulet laqué"],
          en: ["rice", "glazed chicken"],
        },
      },
    ],
  },
  {
    key: "coconutCurryChicken",
    variantKey: "honeySoyChicken",
    title: {
      fr: "Poulet curry-coco express",
      en: "Quick coconut curry chicken",
    },
    short: { fr: "Poulet curry-coco", en: "Coconut curry chicken" },
    hook: {
      fr: "Une seule poêle, version douce.",
      en: "Just one pan, the mellow version.",
    },
    moments: [],
    moods: ["lazy"],
    uses: ["chicken", "rice", "coconutMilk"],
    colors: {
      aura: "#F2B629",
      aura2: "#C2700C",
      ink: "#2A1A02",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFF8D8", at: 0.0 },
            { color: "#F7CF52", at: 0.34 },
            { color: "#E39A16", at: 0.7 },
            { color: "#A86A08", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 1200,
        plannedStartSec: 0,
        workSec: 60,
        visual: "cooker",
        text: {
          fr: "Riz dans le rice cooker, lance-le.",
          en: "Rice in the rice cooker, start it.",
        },
        lane: { fr: "rice cooker", en: "rice cooker" },
        heat: { fr: "cuisson auto", en: "auto cook" },
        timerTag: { fr: "riz", en: "rice" },
        ingredients: {
          fr: ["riz · 150 g", "eau · 180 ml"],
          en: ["rice · 150 g", "water · 180 ml"],
        },
      },
      {
        timerSec: 360,
        plannedStartSec: 60,
        workSec: 60,
        visual: "pan",
        text: {
          fr: "Pendant ce temps : poulet en dés, doré à la poêle.",
          en: "Meanwhile: dice the chicken and brown it in the pan.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "poulet", en: "chicken" },
        ingredients: {
          fr: ["poulet · 2 blancs", "huile"],
          en: ["chicken · 2 breasts", "oil"],
        },
      },
      {
        timerSec: 480,
        plannedStartSec: 420,
        workSec: 30,
        visual: "pan",
        text: {
          fr: "Curry, puis lait de coco. Laisse mijoter.",
          en: "Curry, then coconut milk. Let it simmer.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu doux", en: "low heat" },
        timerTag: { fr: "curry", en: "curry" },
        ingredients: {
          fr: ["curry doux · 1 c.", "lait de coco · 20 cl"],
          en: ["mild curry · 1 tbsp", "coconut milk · 200 ml"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 900,
        workSec: 60,
        visual: "plate",
        text: {
          fr: "Sur le riz, bien nappé.",
          en: "Over the rice, well coated.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: [], en: [] },
      },
    ],
  },
  {
    key: "roastTomatoPasta",
    variantKey: "stretchyMozzaPasta",
    title: {
      fr: "Pâtes, tomates rôties & mozza fondue",
      en: "Pasta, roasted tomatoes & melted mozza",
    },
    short: { fr: "Pâtes tomates-mozza", en: "Tomato-mozza pasta" },
    hook: {
      fr: "Zéro découpe, sauce chaude 100 % fondante.",
      en: "No chopping, a hot sauce that melts all the way.",
    },
    moments: [],
    moods: ["indulgent"],
    uses: ["tomatoes", "mozzarella"],
    colors: {
      aura: "#E5354A",
      aura2: "#FFD9C4",
      ink: "#2A0710",
      gradients: [
        {
          x: 0.66,
          y: 0.28,
          stops: [
            { color: "#FFFBF2", at: 0.0 },
            { color: "#FFF3E6", at: 0.15 },
            { color: "rgba(255, 243, 230, 0)", at: 0.33 },
          ],
        },
        {
          x: 0.3,
          y: 0.62,
          stops: [
            { color: "#FFF1E8", at: 0.0 },
            { color: "rgba(255, 241, 232, 0)", at: 0.2 },
          ],
        },
        {
          x: 0.46,
          y: 0.46,
          stops: [
            { color: "#FF9483", at: 0.0 },
            { color: "#E5354A", at: 0.42 },
            { color: "#9C0F2B", at: 0.8 },
            { color: "#5E0718", at: 1.0 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 900,
        plannedStartSec: 0,
        workSec: 120,
        visual: "oven",
        text: {
          fr: "Four 220 °C. Tomates cerises entières, huile, sel.",
          en: "Oven at 220 °C. Whole cherry tomatoes, oil, salt.",
        },
        lane: { fr: "four", en: "oven" },
        heat: { fr: "220 °C", en: "220 °C" },
        timerTag: { fr: "tomates", en: "tomatoes" },
        ingredients: {
          fr: ["tomates cerises · 250 g", "huile d’olive", "sel"],
          en: ["cherry tomatoes · 250 g", "olive oil", "salt"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 120,
        workSec: 30,
        visual: "pot",
        text: {
          fr: "Mets l’eau des pâtes à chauffer, bien salée.",
          en: "Put the pasta water on to heat, well salted.",
        },
        lane: { fr: "casserole", en: "pot" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "", en: "" },
        ingredients: {
          fr: ["eau · 2 l", "gros sel"],
          en: ["water · 2 l", "coarse salt"],
        },
      },
      {
        timerSec: 600,
        plannedStartSec: 300,
        workSec: 30,
        visual: "pot",
        text: {
          fr: "L’eau bout : pâtes dedans.",
          en: "The water is boiling: pasta in.",
        },
        lane: { fr: "casserole", en: "pot" },
        heat: { fr: "gros bouillons", en: "rolling boil" },
        timerTag: { fr: "pâtes", en: "pasta" },
        ingredients: { fr: ["rigatoni · 120 g"], en: ["rigatoni · 120 g"] },
      },
      {
        timerSec: 0,
        plannedStartSec: 900,
        workSec: 60,
        visual: "bowl",
        text: {
          fr: "Écrase les tomates rôties, ajoute les pâtes.",
          en: "Crush the roasted tomatoes, add the pasta.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: {
          fr: ["tomates rôties", "pâtes égouttées"],
          en: ["roasted tomatoes", "drained pasta"],
        },
      },
      {
        timerSec: 60,
        plannedStartSec: 960,
        workSec: 20,
        visual: "plate",
        text: {
          fr: "Mozza déchirée hors du feu, couvre 1 min.",
          en: "Torn mozza off the heat, cover for 1 min.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "hors du feu", en: "off the heat" },
        timerTag: { fr: "mozza", en: "mozza" },
        ingredients: { fr: ["mozza · 1 boule"], en: ["mozza · 1 ball"] },
      },
    ],
  },
  {
    key: "stretchyMozzaPasta",
    variantKey: "roastTomatoPasta",
    title: { fr: "Pâtes à la mozza qui file", en: "Pasta with stretchy mozza" },
    short: { fr: "Pâtes mozza", en: "Mozza pasta" },
    hook: {
      fr: "Rien d’autre. Douze minutes.",
      en: "Nothing else. Twelve minutes.",
    },
    moments: ["night", "midday"],
    moods: ["lazy", "indulgent"],
    uses: ["mozzarella", "thickCream"],
    colors: {
      aura: "#F1D9A8",
      aura2: "#E8A36A",
      ink: "#2A1A08",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFFFFF", at: 0.0 },
            { color: "#FFF0D8", at: 0.34 },
            { color: "#EBC995", at: 0.7 },
            { color: "#B98B4E", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 600,
        plannedStartSec: 0,
        workSec: 30,
        visual: "pot",
        text: {
          fr: "Pâtes à l’eau bouillante salée.",
          en: "Pasta into salted boiling water.",
        },
        lane: { fr: "casserole", en: "pot" },
        heat: { fr: "gros bouillons", en: "rolling boil" },
        timerTag: { fr: "pâtes", en: "pasta" },
        ingredients: {
          fr: ["penne · 120 g", "eau · 2 l", "gros sel"],
          en: ["penne · 120 g", "water · 2 l", "coarse salt"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 30,
        workSec: 60,
        visual: "board",
        text: {
          fr: "Pendant ce temps : mozza en dés.",
          en: "Meanwhile: dice the mozza.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: ["mozza · ½ boule"], en: ["mozza · ½ ball"] },
      },
      {
        timerSec: 60,
        plannedStartSec: 600,
        workSec: 20,
        visual: "bowl",
        text: {
          fr: "Égoutte, crème, mozza. Couvre 1 min.",
          en: "Drain, add cream and mozza. Cover for 1 min.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "hors du feu", en: "off the heat" },
        timerTag: { fr: "mozza", en: "mozza" },
        ingredients: {
          fr: ["fond de crème", "mozza en dés"],
          en: ["a splash of cream", "diced mozza"],
        },
      },
    ],
  },
  {
    key: "lentilsSausages",
    variantKey: "redLentilCoconut",
    title: { fr: "Lentilles-saucisses", en: "Lentils & sausages" },
    short: { fr: "Lentilles-saucisses", en: "Lentils & sausages" },
    hook: {
      fr: "Ça mijote tout seul, une seule poêle à surveiller.",
      en: "It simmers on its own, just one pan to watch.",
    },
    moments: ["morning"],
    moods: ["indulgent"],
    uses: ["lentils", "sausages"],
    colors: {
      aura: "#9C9A3F",
      aura2: "#7A4A22",
      ink: "#1E1A08",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#F6EDC9", at: 0.0 },
            { color: "#C2BC72", at: 0.34 },
            { color: "#7F7837", at: 0.7 },
            { color: "#4A3F1C", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 1500,
        plannedStartSec: 0,
        workSec: 90,
        visual: "pot",
        text: {
          fr: "Lentilles rincées, eau froide, laisse frémir.",
          en: "Rinsed lentils, cold water, let them simmer.",
        },
        lane: { fr: "casserole", en: "pot" },
        heat: { fr: "frémissement", en: "simmer" },
        timerTag: { fr: "lentilles", en: "lentils" },
        ingredients: {
          fr: ["lentilles vertes · 200 g", "eau froide · 3 fois leur volume"],
          en: ["green lentils · 200 g", "cold water · 3 times their volume"],
        },
      },
      {
        timerSec: 600,
        plannedStartSec: 120,
        workSec: 60,
        visual: "pan",
        text: {
          fr: "Oignon mixé, feu doux, jusqu’à ce qu’il disparaisse.",
          en: "Blended onion, low heat, until it melts away.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu doux", en: "low heat" },
        timerTag: { fr: "oignon", en: "onion" },
        ingredients: { fr: ["oignon · 1, mixé"], en: ["onion · 1, blended"] },
      },
      {
        timerSec: 360,
        plannedStartSec: 720,
        workSec: 30,
        visual: "pan",
        text: {
          fr: "Saucisses dorées entières dans la même poêle.",
          en: "Brown the whole sausages in the same pan.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu moyen", en: "medium heat" },
        timerTag: { fr: "saucisses", en: "sausages" },
        ingredients: { fr: ["saucisses · 2"], en: ["sausages · 2"] },
      },
      {
        timerSec: 300,
        plannedStartSec: 1500,
        workSec: 60,
        visual: "bowl",
        text: {
          fr: "Égoutte, mélange tout, laisse s’imprégner.",
          en: "Drain, mix everything, let the flavors soak in.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "feu coupé", en: "heat off" },
        timerTag: { fr: "repos", en: "rest" },
        ingredients: {
          fr: ["paprika fumé · 1 c."],
          en: ["smoked paprika · 1 tsp"],
        },
      },
    ],
  },
  {
    key: "redLentilCoconut",
    variantKey: "lentilsSausages",
    title: {
      fr: "Lentilles corail, coco & saucisse",
      en: "Red lentils, coconut & sausage",
    },
    short: { fr: "Lentilles corail", en: "Red lentils" },
    hook: {
      fr: "Plus rapide : les corail fondent en 15 min.",
      en: "Quicker: red lentils melt in 15 minutes.",
    },
    moments: [],
    moods: ["light"],
    uses: ["sausages", "coconutMilk"],
    colors: {
      aura: "#E07B4F",
      aura2: "#9C4A22",
      ink: "#2A0E05",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFE9D6", at: 0.0 },
            { color: "#F29A63", at: 0.34 },
            { color: "#C9562E", at: 0.7 },
            { color: "#7E2E17", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 600,
        plannedStartSec: 0,
        workSec: 60,
        visual: "pan",
        text: {
          fr: "Oignon mixé, fondu à feu doux.",
          en: "Blended onion, softened over low heat.",
        },
        lane: { fr: "cocotte", en: "Dutch oven" },
        heat: { fr: "feu doux", en: "low heat" },
        timerTag: { fr: "oignon", en: "onion" },
        ingredients: { fr: ["oignon · 1, mixé"], en: ["onion · 1, blended"] },
      },
      {
        timerSec: 300,
        plannedStartSec: 300,
        workSec: 30,
        visual: "pan",
        text: {
          fr: "Saucisses en rondelles, dorées à part.",
          en: "Sliced sausages, browned separately.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu moyen", en: "medium heat" },
        timerTag: { fr: "saucisses", en: "sausages" },
        ingredients: { fr: ["saucisses · 2"], en: ["sausages · 2"] },
      },
      {
        timerSec: 900,
        plannedStartSec: 600,
        workSec: 30,
        visual: "pot",
        text: {
          fr: "Corail, coco, eau dans la cocotte.",
          en: "Red lentils, coconut milk and water in the Dutch oven.",
        },
        lane: { fr: "cocotte", en: "Dutch oven" },
        heat: { fr: "frémissement", en: "simmer" },
        timerTag: { fr: "corail", en: "red lentils" },
        ingredients: {
          fr: [
            "lentilles corail · 200 g",
            "lait de coco · 40 cl",
            "curry doux",
          ],
          en: ["red lentils · 200 g", "coconut milk · 400 ml", "mild curry"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 1500,
        workSec: 60,
        visual: "plate",
        text: { fr: "Tout ensemble. Sel.", en: "All together. Salt." },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: [], en: [] },
      },
    ],
  },
  {
    key: "mozzaToastie",
    title: {
      fr: "Croque mozza-parmesan à la poêle",
      en: "Pan-fried mozza-parmesan toastie",
    },
    short: { fr: "Croque mozza", en: "Mozza toastie" },
    hook: { fr: "Une seule assiette à laver.", en: "Just one plate to wash." },
    moments: ["night"],
    moods: ["lazy", "indulgent"],
    uses: ["mozzarella", "thickCream", "parmesan"],
    colors: {
      aura: "#FFD23F",
      aura2: "#FF9F1C",
      ink: "#2A1D00",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFFCE4", at: 0.0 },
            { color: "#FFE066", at: 0.34 },
            { color: "#F5B700", at: 0.7 },
            { color: "#C98A00", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 0,
        plannedStartSec: 0,
        workSec: 90,
        visual: "board",
        text: {
          fr: "Tartine de crème, mozza, parmesan râpé, referme.",
          en: "Spread with cream, add mozza and grated parmesan, close it.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: {
          fr: [
            "pain de mie · 2 tranches",
            "fond de crème",
            "mozza",
            "parmesan",
          ],
          en: [
            "sandwich bread · 2 slices",
            "a splash of cream",
            "mozza",
            "parmesan",
          ],
        },
      },
      {
        timerSec: 360,
        plannedStartSec: 90,
        workSec: 20,
        visual: "pan",
        text: {
          fr: "Poêle feu moyen, couvercle, 3 min par face.",
          en: "Pan over medium heat, lid on, 3 min per side.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu moyen", en: "medium heat" },
        timerTag: { fr: "croque", en: "toastie" },
        ingredients: {
          fr: ["le croque", "noisette de beurre"],
          en: ["the toastie", "a knob of butter"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 510,
        workSec: 30,
        visual: "plate",
        text: {
          fr: "Coupe en triangles, mange chaud.",
          en: "Cut into triangles, eat it hot.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: [], en: [] },
      },
    ],
  },
  {
    key: "riceChickenLeeks",
    title: {
      fr: "Riz, poulet & poireaux fondus",
      en: "Rice, chicken & melted leeks",
    },
    short: { fr: "Riz-poireaux", en: "Rice & leeks" },
    hook: {
      fr: "Les poireaux fondus passent tout seuls, rien de cru.",
      en: "Melted leeks go down easy, nothing raw.",
    },
    moments: ["midday"],
    moods: ["light"],
    uses: ["chicken", "rice", "leeks"],
    colors: {
      aura: "#8FE06A",
      aura2: "#2FA58A",
      ink: "#0F2A12",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#F5FFE8", at: 0.0 },
            { color: "#BDEC90", at: 0.34 },
            { color: "#5DB462", at: 0.7 },
            { color: "#2F7A4A", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 1200,
        plannedStartSec: 0,
        workSec: 60,
        visual: "cooker",
        text: {
          fr: "Riz dans le rice cooker, lance-le.",
          en: "Rice in the rice cooker, start it.",
        },
        lane: { fr: "rice cooker", en: "rice cooker" },
        heat: { fr: "cuisson auto", en: "auto cook" },
        timerTag: { fr: "riz", en: "rice" },
        ingredients: {
          fr: ["riz · 150 g", "eau · 180 ml"],
          en: ["rice · 150 g", "water · 180 ml"],
        },
      },
      {
        timerSec: 900,
        plannedStartSec: 60,
        workSec: 180,
        visual: "pan",
        text: {
          fr: "Pendant ce temps : poireaux émincés, fondus à couvert.",
          en: "Meanwhile: sliced leeks, softened under a lid.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu doux", en: "low heat" },
        timerTag: { fr: "poireaux", en: "leeks" },
        ingredients: {
          fr: ["poireaux · 2", "beurre"],
          en: ["leeks · 2", "butter"],
        },
      },
      {
        timerSec: 360,
        plannedStartSec: 960,
        workSec: 30,
        visual: "pan",
        text: {
          fr: "Poulet poêlé avec les poireaux.",
          en: "Pan-fry the chicken with the leeks.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu moyen", en: "medium heat" },
        timerTag: { fr: "poulet", en: "chicken" },
        ingredients: { fr: ["poulet · 1 blanc"], en: ["chicken · 1 breast"] },
      },
      {
        timerSec: 0,
        plannedStartSec: 1320,
        workSec: 60,
        visual: "plate",
        text: {
          fr: "Riz, poulet, poireaux : on mélange.",
          en: "Rice, chicken, leeks: mix it all.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: [], en: [] },
      },
    ],
  },
  {
    key: "roastSweetPotato",
    variantKey: "sweetPotatoGratin",
    title: {
      fr: "Patate douce rôtie & poulet miel-soja",
      en: "Roast sweet potato & honey-soy chicken",
    },
    short: { fr: "Patate douce", en: "Sweet potato" },
    hook: {
      fr: "Rôtie, elle prend le sucré-salé que tu aimes.",
      en: "Roasted, it takes on the sweet and salty you love.",
    },
    moments: [],
    moods: ["indulgent"],
    uses: ["sweetPotato", "chicken"],
    colors: {
      aura: "#FF7A2E",
      aura2: "#D9467A",
      ink: "#2A0E05",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFEDD9", at: 0.0 },
            { color: "#FFA05A", at: 0.34 },
            { color: "#E8562A", at: 0.7 },
            { color: "#A8311E", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 1500,
        plannedStartSec: 0,
        workSec: 180,
        visual: "oven",
        text: {
          fr: "Four 210 °C. Patate douce en cubes, huile, sel, sur la plaque.",
          en: "Oven at 210 °C. Sweet potato cubes, oil, salt, on the tray.",
        },
        lane: { fr: "four", en: "oven" },
        heat: { fr: "210 °C", en: "210 °C" },
        timerTag: { fr: "patate", en: "sweet potato" },
        ingredients: {
          fr: ["patate douce · 2", "huile", "sel"],
          en: ["sweet potatoes · 2", "oil", "salt"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 180,
        workSec: 240,
        visual: "board",
        text: {
          fr: "Pendant ce temps : poulet en dés, sauce miel-soja.",
          en: "Meanwhile: dice the chicken, make the honey-soy sauce.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: {
          fr: ["poulet · 2 blancs", "miel · 2 c.", "soja · 3 c."],
          en: ["chicken · 2 breasts", "honey · 2 tbsp", "soy · 3 tbsp"],
        },
      },
      {
        timerSec: 480,
        plannedStartSec: 1020,
        workSec: 30,
        visual: "pan",
        text: {
          fr: "Poulet à la poêle, la sauce à la fin pour laquer.",
          en: "Chicken in the pan, sauce at the end to glaze.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "poulet", en: "chicken" },
        ingredients: {
          fr: ["poulet", "sauce miel-soja"],
          en: ["chicken", "honey-soy sauce"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 1500,
        workSec: 60,
        visual: "plate",
        text: { fr: "Mélange, sers chaud.", en: "Mix, serve hot." },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: [], en: [] },
      },
    ],
  },
  {
    key: "sweetPotatoGratin",
    variantKey: "roastSweetPotato",
    title: {
      fr: "Gratin patate douce-mozza",
      en: "Sweet potato & mozza gratin",
    },
    short: { fr: "Gratin patate douce", en: "Sweet potato gratin" },
    hook: {
      fr: "Fondant, gratiné, rien de cru.",
      en: "Melting, golden on top, nothing raw.",
    },
    moments: [],
    moods: ["indulgent"],
    uses: ["sweetPotato", "mozzarella", "thickCream"],
    colors: {
      aura: "#F28C38",
      aura2: "#C2502A",
      ink: "#2A1205",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFF0DE", at: 0.0 },
            { color: "#F7B26A", at: 0.34 },
            { color: "#DE6E33", at: 0.7 },
            { color: "#9C3A18", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 0,
        plannedStartSec: 0,
        workSec: 420,
        visual: "board",
        text: {
          fr: "Four 190 °C. Patate douce en fines rondelles.",
          en: "Oven at 190 °C. Sweet potato in thin slices.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "190 °C", en: "190 °C" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: ["patate douce · 2"], en: ["sweet potatoes · 2"] },
      },
      {
        timerSec: 0,
        plannedStartSec: 420,
        workSec: 300,
        visual: "bowl",
        text: {
          fr: "Couches de patate, crème, sel, muscade.",
          en: "Layers of sweet potato, cream, salt, nutmeg.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: {
          fr: ["fond de crème", "muscade", "sel"],
          en: ["a splash of cream", "nutmeg", "salt"],
        },
      },
      {
        timerSec: 2100,
        plannedStartSec: 720,
        workSec: 20,
        visual: "oven",
        text: {
          fr: "Mozza dessus, au four.",
          en: "Mozza on top, into the oven.",
        },
        lane: { fr: "four", en: "oven" },
        heat: { fr: "190 °C", en: "190 °C" },
        timerTag: { fr: "gratin", en: "gratin" },
        ingredients: { fr: ["mozza · 1 boule"], en: ["mozza · 1 ball"] },
      },
    ],
  },
  {
    key: "chickenFriedRice",
    title: { fr: "Riz sauté poulet-soja", en: "Chicken-soy fried rice" },
    short: { fr: "Riz sauté", en: "Fried rice" },
    hook: {
      fr: "Dix minutes à la poêle, parfait pour midi.",
      en: "Ten minutes in the pan, perfect for lunch.",
    },
    moments: [],
    moods: ["lazy"],
    uses: ["chicken", "rice", "eggs"],
    colors: {
      aura: "#D99A4E",
      aura2: "#8E5A1F",
      ink: "#2A1605",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFF3DC", at: 0.0 },
            { color: "#E9B864", at: 0.34 },
            { color: "#C47A2A", at: 0.7 },
            { color: "#7E4512", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 300,
        plannedStartSec: 0,
        workSec: 60,
        visual: "pan",
        text: {
          fr: "Poulet en dés, saisi à feu vif.",
          en: "Diced chicken, seared over high heat.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "poulet", en: "chicken" },
        ingredients: { fr: ["poulet · 1 blanc"], en: ["chicken · 1 breast"] },
      },
      {
        timerSec: 0,
        plannedStartSec: 60,
        workSec: 60,
        visual: "bowl",
        text: {
          fr: "Pendant ce temps : bats l’œuf.",
          en: "Meanwhile: beat the egg.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: ["œuf · 1"], en: ["egg · 1"] },
      },
      {
        timerSec: 240,
        plannedStartSec: 300,
        workSec: 20,
        visual: "pan",
        text: { fr: "Riz, soja, œuf battu.", en: "Rice, soy, beaten egg." },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "riz", en: "rice" },
        ingredients: {
          fr: ["riz d’hier", "soja · 2 c."],
          en: ["yesterday’s rice", "soy · 2 tbsp"],
        },
      },
      {
        timerSec: 120,
        plannedStartSec: 540,
        workSec: 10,
        visual: "pan",
        text: { fr: "Saute 2 min. Sers.", en: "Stir-fry for 2 min. Serve." },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "final", en: "finish" },
        ingredients: { fr: [], en: [] },
      },
    ],
  },
  {
    key: "sweetPotatoSoup",
    title: {
      fr: "Velouté patate douce, mozza fondue",
      en: "Sweet potato soup with melted mozza",
    },
    short: { fr: "Velouté patate douce", en: "Sweet potato soup" },
    hook: {
      fr: "Un bol doux, la mozza file au fond.",
      en: "A soft bowl, with mozza melting at the bottom.",
    },
    moments: ["night"],
    moods: ["light", "lazy"],
    uses: ["sweetPotato", "mozzarella"],
    colors: {
      aura: "#F0A35E",
      aura2: "#B9567D",
      ink: "#2A1205",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFF2E2", at: 0.0 },
            { color: "#F6BA7A", at: 0.34 },
            { color: "#E2803F", at: 0.7 },
            { color: "#9E4A1C", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 1080,
        plannedStartSec: 0,
        workSec: 240,
        visual: "pot",
        text: {
          fr: "Patate douce en cubes dans le bouillon.",
          en: "Sweet potato cubes into the stock.",
        },
        lane: { fr: "casserole", en: "pot" },
        heat: { fr: "frémissement", en: "simmer" },
        timerTag: { fr: "velouté", en: "soup" },
        ingredients: {
          fr: ["patate douce · 2", "bouillon · 75 cl"],
          en: ["sweet potatoes · 2", "stock · 750 ml"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 1080,
        workSec: 120,
        visual: "bowl",
        text: { fr: "Mixe.", en: "Blend." },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: ["mixeur plongeant"], en: ["stick blender"] },
      },
      {
        timerSec: 0,
        plannedStartSec: 1200,
        workSec: 60,
        visual: "plate",
        text: {
          fr: "Mozza en morceaux au fond du bol.",
          en: "Mozza pieces at the bottom of the bowl.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: ["mozza · ½ boule"], en: ["mozza · ½ ball"] },
      },
    ],
  },
  {
    key: "zucchiniQuiche",
    title: {
      fr: "Quiche courgettes-champignons",
      en: "Zucchini-mushroom quiche",
    },
    short: { fr: "Quiche courgettes", en: "Zucchini quiche" },
    hook: { fr: "Ta préférée.", en: "Your favorite." },
    moments: ["morning", "dusk", "evening"],
    moods: ["indulgent"],
    uses: ["thickCream", "zucchini", "mushrooms"],
    colors: {
      aura: "#D9C25E",
      aura2: "#7FA046",
      ink: "#1E1A06",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFF8E0", at: 0.0 },
            { color: "#F2D48A", at: 0.34 },
            { color: "#B9B45A", at: 0.7 },
            { color: "#6F7A2E", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 0,
        plannedStartSec: 0,
        workSec: 120,
        visual: "board",
        text: {
          fr: "Four 190 °C. Étale la pâte dans le moule, pique-la.",
          en: "Oven at 190 °C. Roll the pastry into the tin, prick it.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "190 °C", en: "190 °C" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: ["pâte brisée · 1"], en: ["shortcrust pastry · 1"] },
      },
      {
        timerSec: 480,
        plannedStartSec: 120,
        workSec: 180,
        visual: "pan",
        text: {
          fr: "Courgette et champignons en lamelles, poêlés jusqu’à ce qu’ils rendent leur eau.",
          en: "Sliced zucchini and mushrooms, pan-fried until they release their water.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "légumes", en: "veggies" },
        ingredients: {
          fr: ["courgette · 1", "champignons · 250 g", "huile"],
          en: ["zucchini · 1", "mushrooms · 250 g", "oil"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 300,
        workSec: 180,
        visual: "bowl",
        text: {
          fr: "Pendant ce temps : bats œufs, crème, parmesan râpé, sel, poivre.",
          en: "Meanwhile: beat eggs, cream, grated parmesan, salt, pepper.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: {
          fr: ["œufs · 3", "fond de crème", "parmesan · 40 g"],
          en: ["eggs · 3", "a splash of cream", "parmesan · 40 g"],
        },
      },
      {
        timerSec: 1800,
        plannedStartSec: 660,
        workSec: 60,
        visual: "oven",
        text: {
          fr: "Légumes sur la pâte, appareil par-dessus. Au four.",
          en: "Veggies on the pastry, egg mix on top. Into the oven.",
        },
        lane: { fr: "four", en: "oven" },
        heat: { fr: "190 °C", en: "190 °C" },
        timerTag: { fr: "quiche", en: "quiche" },
        ingredients: {
          fr: ["appareil", "légumes poêlés"],
          en: ["egg mix", "pan-fried veggies"],
        },
      },
      {
        timerSec: 300,
        plannedStartSec: 2460,
        workSec: 20,
        visual: "plate",
        text: {
          fr: "Laisse tiédir avant de couper.",
          en: "Let it cool a little before cutting.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "repos", en: "rest" },
        ingredients: { fr: [], en: [] },
      },
    ],
  },
  {
    key: "chickenNoodles",
    title: {
      fr: "Nouilles sautées poulet-courgette",
      en: "Chicken-zucchini stir-fried noodles",
    },
    short: { fr: "Nouilles sautées", en: "Stir-fried noodles" },
    hook: { fr: "Sautées en 12 minutes.", en: "Stir-fried in 12 minutes." },
    moments: ["midday", "dusk", "evening"],
    moods: ["lazy"],
    uses: ["chicken", "noodles", "zucchini"],
    colors: {
      aura: "#E8A048",
      aura2: "#8E4A18",
      ink: "#2A1405",
      gradients: [
        {
          x: 0.42,
          y: 0.36,
          stops: [
            { color: "#FFF0D2", at: 0.0 },
            { color: "#F0B456", at: 0.34 },
            { color: "#C46E24", at: 0.7 },
            { color: "#6E3810", at: 0.95 },
          ],
        },
      ],
    },
    steps: [
      {
        timerSec: 0,
        plannedStartSec: 0,
        workSec: 30,
        visual: "pot",
        text: {
          fr: "Mets l’eau à bouillir pour les nouilles.",
          en: "Put the water on to boil for the noodles.",
        },
        lane: { fr: "casserole", en: "pot" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: ["eau · 1,5 l"], en: ["water · 1.5 l"] },
      },
      {
        timerSec: 0,
        plannedStartSec: 30,
        workSec: 240,
        visual: "board",
        text: {
          fr: "Pendant ce temps : poulet en lanières, courgette en bâtonnets, sauce soja-miel-ail.",
          en: "Meanwhile: chicken in strips, zucchini in sticks, soy-honey-garlic sauce.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: {
          fr: [
            "poulet · 1 blanc",
            "courgette · 1",
            "soja · 3 c.",
            "miel · 1 c.",
            "ail · 1 gousse",
          ],
          en: [
            "chicken · 1 breast",
            "zucchini · 1",
            "soy · 3 tbsp",
            "honey · 1 tbsp",
            "garlic · 1 clove",
          ],
        },
      },
      {
        timerSec: 240,
        plannedStartSec: 270,
        workSec: 20,
        visual: "pot",
        text: {
          fr: "Nouilles dans l’eau bouillante, puis égoutte.",
          en: "Noodles into the boiling water, then drain.",
        },
        lane: { fr: "casserole", en: "pot" },
        heat: { fr: "gros bouillons", en: "rolling boil" },
        timerTag: { fr: "nouilles", en: "noodles" },
        ingredients: { fr: ["nouilles · 125 g"], en: ["noodles · 125 g"] },
      },
      {
        timerSec: 240,
        plannedStartSec: 290,
        workSec: 30,
        visual: "pan",
        text: {
          fr: "Poulet saisi à feu vif.",
          en: "Chicken seared over high heat.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "poulet", en: "chicken" },
        ingredients: { fr: ["huile", "poulet"], en: ["oil", "chicken"] },
      },
      {
        timerSec: 120,
        plannedStartSec: 530,
        workSec: 20,
        visual: "pan",
        text: {
          fr: "Courgette, nouilles, sauce : saute 2 min.",
          en: "Zucchini, noodles, sauce: stir-fry for 2 min.",
        },
        lane: { fr: "poêle", en: "pan" },
        heat: { fr: "feu vif", en: "high heat" },
        timerTag: { fr: "sauté", en: "stir-fry" },
        ingredients: {
          fr: ["nouilles", "courgette", "sauce"],
          en: ["noodles", "zucchini", "sauce"],
        },
      },
      {
        timerSec: 0,
        plannedStartSec: 650,
        workSec: 60,
        visual: "plate",
        text: {
          fr: "Un œuf au plat dessus si tu veux.",
          en: "A fried egg on top if you like.",
        },
        lane: { fr: "toi", en: "you" },
        heat: { fr: "", en: "" },
        timerTag: { fr: "", en: "" },
        ingredients: { fr: ["œuf · 1"], en: ["egg · 1"] },
      },
    ],
  },
];

/** Les recettes de démo dans une langue, prêtes à jouer ou à importer. */
export function demoRecipes(locale: Locale): RecipeInput[] {
  return DEMO_RECIPES.map((recipe) => ({
    ...recipe,
    locale,
    title: recipe.title[locale],
    short: recipe.short[locale],
    hook: recipe.hook[locale],
    steps: recipe.steps.map((step) => ({
      ...step,
      text: step.text[locale],
      lane: step.lane[locale],
      heat: step.heat[locale],
      timerTag: step.timerTag[locale],
      ingredients: step.ingredients[locale],
    })),
  }));
}
