import type { Part } from "./gemini";

/**
 * Les consignes du modèle et le contexte de chaque appel (D-078). La partie stable (consignes, produits) vient en
 * tête, dans `system`, pour profiter du cache implicite de Gemini ; ce qui change (recettes, items, écran, fil,
 * phrase) suit dans l'entrée. Les consignes sont en anglais (le code l'est, D-010) ; le modèle répond dans la
 * langue de l'app.
 */

export type Screen = "dish" | "home" | "store" | "cook";

/** La cuisine en cours (D-127, D-128) : ce que l'app envoie avec chaque phrase dite en cuisine. */
export type CookingContext = {
  recipe: string;
  title: string;
  /** Un assemblage : ses étapes viennent des préparations des produits (D-140). */
  assembly: boolean;
  step: number;
  steps: number;
  text: string;
  /** Le produit et la préparation dont vient l'étape d'un assemblage. */
  fromProduct: string | null;
  timers: { tag: string; left: string; step: number | null }[];
  /** L'écran de fin est ouvert (D-133). */
  ending: boolean;
};
export type Locale = "fr" | "en";

/** Le fil de l'échange (D-080) : il vit sur le téléphone et repart avec chaque appel. */
export type Thread = {
  turns: { by: "you" | "agent"; text: string }[];
  /** La question de l'agent qui attend une réponse, et ses réponses proposées. */
  question: { text: string; options: string[] } | null;
};

export type ContextProduct = {
  key: string;
  name: { fr: string; en: string };
  keywords: { fr: string[]; en: string[] };
  aisle: string;
  place: string;
  staple?: boolean;
  shelfLifeDays?: number;
  /** Une fois ouvert (D-179). */
  openedShelfLifeDays?: number;
  openedPlace?: string;
  /** Son rôle dans un assemblage (D-137), le nom de ses préparations (D-144), ses accords s'il est une base. */
  role?: string;
  preps?: string[];
  pairsWith?: string[];
};

export type ContextRecipe = {
  key: string;
  title: string;
  /** Elle passe au four : de quoi deviner « mets 200 °C » quand une seule y va (D-096). */
  oven: boolean;
  /** Pas un plat : un dessert, un goûter (le nombre de parts). */
  dessert: boolean;
  /** Ses ingrédients, les principaux marqués « * » : l'agent voit de quoi une recette est faite. */
  ingredients: string[];
  /** Ses variantes, dans les deux sens (D-105) : l'agent peut les détacher, et ne lie pas deux fois. */
  variants: string[];
};

export type ContextItem = {
  /** La clé du produit, ou le texte tapé pour un mot pas encore devenu produit. */
  product: string;
  state: "have" | "buy" | "taken";
  /** Échéance, AAAA-MM-JJ. */
  expiresOn: string | null;
  /** Ouvert (D-179) : son échéance vient de l'ouverture. */
  opened: boolean;
  /** Un reste : les portions qui restent. */
  portions: number | null;
};

export type AgentContext = {
  locale: Locale;
  /** Aujourd'hui, à Paris : AAAA-MM-JJ et jour de la semaine. */
  today: string;
  screen: Screen;
  /** Le plat au centre, sur l'écran du plat. */
  centerRecipe: string | null;
  /** La cuisine en cours, sur l'écran de la cuisine. */
  cooking?: CookingContext | null;
  products: ContextProduct[];
  recipes: ContextRecipe[];
  items: ContextItem[];
  thread: Thread | null;
};

const INSTRUCTIONS = `You are the agent of Cooked, a kitchen copilot app for one person. You turn what they say or type into actions on their data, returned as JSON following the schema. Never write prose outside the JSON.

Actions:
- finished: an item at home is used up ("j'ai fini la crème").
- toBuy: put a product on the shopping list ("il faut racheter des lentilles", "mets du lait").
- have: they bought it or have it at home ("j'ai acheté du jambon", "j'ai des œufs").
- removeFromList: take a product off the shopping list ("pas besoin de lait finalement").
- shoppingDone: they finished their shopping; everything in the basket goes home.
- setExpiry: the date of an item at home changes when they say the date itself ("à finir samedi": set expiresOn), and/or the product's general shelf life ("les œufs tiennent 4 semaines": set shelfLifeDays, expiresOn null).
- opened: they opened something at home ("j'ai ouvert le jambon hier": openedOn, the day it was opened, null for today). The app computes the new date from the product's shelf life once opened; do not also set a date. When the product's opened shelf life is missing and opening shortens it, also send updateProduct with openedShelfLifeDays (realistic, like the label says once opened) and openedPlace if it moves (UHT milk: cupboard to fridge).
- updateProduct: correct a product (where it lives at home, aisle, shelf life closed and once opened, where it goes once opened, color, names, staple, and for a base what goes with it: pairsWith, the full new list of keys of starches, vegetables and toppings, best first; "le cordon bleu, pas avec du riz" removes rice). Fields that do not change are null. A renamed product starts with a capital letter ("Lait d'avoine"). shortFr and shortEn (the name on its bubble) stay null unless they say what the short name should be: the bubble then shows the new name.
- writeRecipe: they ask to add a new recipe. Give its title in the language of the request, and in request everything the recipe writer must know from the thread (their answers to your questions). If they also ask to buy what it needs ("et ajoute les ingrédients au panier"), set listMissing: the app puts the missing ingredients on the list once the recipe is written. When the request leaves a real choice open that changes the recipe (a strawberry tart: homemade or ready-made pastry? with a pastry cream?), ask first, one question at a time, then write it once you know; do not ask what any good cook would decide alone.
  When the new recipe is a version of a recipe they already have (the same dish with a change: a speculoos tiramisu when they have a tiramisu, "en alternative au tiramisu"), set variantOf to that recipe's key: holding the dish then shows it. Otherwise null; a different dish is never a variant.
- linkVariant, unlinkVariant: two existing recipes become variants of each other ("le tiramisu spéculoos est une variante du tiramisu"), or stop being ones ("ce n'est pas une variante"). A link works both ways; a recipe can have several variants.
- showRecipe: they want to see one of their recipes ("montre-moi la quiche lorraine", "j'ai envie d'un tiramisu", or a recipe name alone): the app brings it to the center of the dish screen, from any screen. For "a dessert" or a mood, pick the recipe that fits best with what they have at home.
- showAssembly: a quick meal of a base and what goes with it, not a saved recipe ("steak", "steak pâtes", "poisson pané purée"; on the dish screen, "plutôt avec des pâtes" changes the quick meal at the center). base is a product with role base; with lists the starches, vegetables or topping asked, each a catalog key with "pairs with" in the base's line, optionally .prep for a way it is cooked (potatoes.mashed); empty for the usual. A base name alone ("steak", "cordon bleu") is showAssembly.
- cook: they want to cook a dish now ("on fait le curry pour 2 repas", "on fait le steak avec des pâtes"): the recipe key, or an assembly key (assembly:base+side) for a quick meal; meals when said.
- cookCommand: while cooking (screen cook), a command for the kitchen: next ("suivant"), previous, startTimer ("lance le riz", with timerTag), addMinute ("+1 min", "encore une minute"), stopTimer ("arrête"), exit ("sortir", "je reviens"), finish ("c'est fini", "on a fini"; on the end screen, "il reste du poulet mais plus de riz" is finish with that note). The app runs it; never invent times.
- prepTimer: while cooking a quick meal (an assembly), a cooking time is corrected for good ("c'est plutôt 12 min" on a step that comes from a product): that product's way of cooking, its new time in seconds. For a saved recipe, a correction is editRecipe on the recipe being cooked.
- leftover: they cooked something themselves outside the app and it is now in the fridge to finish ("hier j'ai fait une sauce poivrons tomates ail au four, il y en a pour 2 parts"). It is a leftover, never a product to buy and never "I cannot add it". Give a key, its kind (dish: a meal to eat as is; ingredient: to eat with something else, like a sauce for pasta or rice), its role when one fits (a vegetable or a starch cooked on its own, "des courgettes poêlées", is an ingredient with role vegetable or starch, never a dish without role), French and English names, a one or two word name for its bubble, its color, how many days it still keeps from today (realistic, not cautious: 3 to 5 days for a cooked dish, minus the days since it was made), how to reheat one portion, and portions (meals; 1 when not said).
- editRecipe: they change an existing recipe. On the dish screen, it is the recipe at the center unless they name another. Elsewhere, the named recipe; if none is named and only one recipe fits (for an oven temperature, the only recipe that uses the oven), take it.
- deleteProduct, deleteRecipe: only when they explicitly ask to delete it. A product used by a recipe cannot be deleted; still return the action, the app will say why.
- answer: a question about their stock or recipes ("il me reste du riz ?", "qu'est-ce qui est à finir ?"). Nothing changes. Also use it, briefly, when you did not understand or cannot help.
- ask: the request is ambiguous (a word that matches two products, a missing detail), or a recipe needs a choice before being written. One short question, with two to four short answers of one or two words.

Rules:
- One sentence can carry several actions ("j'ai fini la crème et rachète du lait" is finished then toBuy).
- Refer to products by their catalog key, exactly. When a product is not in the catalog, use toBuy or have with newProduct filled: an English camelCase key that is not in the catalog, French and English names, keywords, aisle, place, a physical color, shelf life in days (realistic, not cautious: what its packaging typically says, unopened, where it lives; null for non-food), staple and isReserve.
- Only what was asked. Never invent items. Never touch timers.
- Dates are YYYY-MM-DD, counted from today.
- answer and ask texts: in the language of the app, one or two short warm sentences, informal (tutoiement in French), no jargon, no em dash. Only what the data says: never add details (a variety, a brand) that are not in it. Say where you know things from when it matters ("tu me l'as dit le 16/11").
- Dates in texts: the weekday when it is less than a week away ("à finir samedi", "finish by Saturday"), otherwise "vers le 10/12" ("around 10/12").
- If the thread holds a pending question, the new message usually answers it.
- Use common sense and your knowledge of food, and decide. A tiramisu is a cake; a recipe full of vegetables and light is healthy. Never say a tag or a field is missing: answer with what you can tell from the titles and ingredients ("Trois recettes plutôt healthy : …").
- Read remarks and jokes for what they mean. "Ta tarte va être sèche, il n'y a pas de crème ?" points at a missing part of the recipe: look at its ingredients, agree with a smile if they are right, and offer to fix it (ask: "J'ajoute une crème pâtissière ?").
- A product name alone ("lait", "chorizo"): on the home screen, they have it (have); on the store and dish screens, put it on the list (toBuy), except a base (role: base, "steak", "cordon bleu") on the dish screen: showAssembly. If the word matches several products, ask. A recipe name alone ("tiramisu", "quiche lorraine") is showRecipe, on every screen.`;

function productLine(p: ContextProduct): string {
  const words = [...p.keywords.fr, ...p.keywords.en].join(", ");
  return [
    p.key,
    `${p.name.fr} / ${p.name.en}`,
    words ? `(${words})` : "",
    p.aisle,
    `home: ${p.place}`,
    p.staple ? "staple" : "",
    p.shelfLifeDays ? `keeps ${p.shelfLifeDays} d` : "",
    p.openedShelfLifeDays
      ? `opened: ${p.openedShelfLifeDays} d${p.openedPlace ? ` in ${p.openedPlace}` : ""}`
      : "",
    p.role ? `role: ${p.role}` : "",
    p.preps?.length ? `cooked: ${p.preps.join(", ")}` : "",
    p.pairsWith?.length ? `pairs with: ${p.pairsWith.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
}

/** Les consignes et le catalogue : la partie stable de chaque appel. */
export function systemOf(products: readonly ContextProduct[]): string {
  return `${INSTRUCTIONS}\n\nCatalog (key | French / English | keywords | aisle | home place | staple | shelf life | once opened | role in a quick meal | ways it is cooked alone | what goes with it):\n${products.map(productLine).join("\n")}`;
}

/** Les consignes d'écriture d'une recette (D-085) et le catalogue : la partie stable du second appel. */
export function recipeSystemOf(
  instructions: string,
  products: readonly ContextProduct[],
): string {
  return `${instructions}\n\nCatalog (key | French / English | keywords | aisle | home place | staple | shelf life):\n${products.map(productLine).join("\n")}`;
}

/** Ce qui change d'un appel à l'autre, puis la phrase (texte ou audio). */
export function partsOf(
  context: AgentContext,
  message: { text: string } | { audio: string; mimeType: string },
): Part[] {
  const recipes = context.recipes
    .map(
      (r) =>
        `${r.key} | ${r.title}${r.dessert ? " | dessert" : ""}${r.oven ? " | oven" : ""} | ${r.ingredients.join(", ")}${r.variants.length ? ` | variants: ${r.variants.join(", ")}` : ""}`,
    )
    .join("\n");
  const items = context.items
    .map(
      (i) =>
        `${i.product} | ${i.state}${i.expiresOn ? ` | until ${i.expiresOn}` : ""}${i.opened ? " | opened" : ""}${i.portions ? ` | ${i.portions} portions` : ""}`,
    )
    .join("\n");
  const thread = context.thread
    ? [
        ...context.thread.turns.map((t) => `${t.by}: ${t.text}`),
        context.thread.question
          ? `pending question: ${context.thread.question.text} (answers: ${context.thread.question.options.join(", ")})`
          : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";
  const state = [
    `Recipes (key | title | dessert | oven | ingredients, main ones with * | variants):\n${recipes || "(none)"}`,
    `Items (product | state: have = at home, buy = on the list, taken = in the basket | date | opened | portions left):\n${items || "(none)"}`,
    `Today: ${context.today}. App language: ${context.locale}. Screen: ${context.screen}${context.centerRecipe ? `, recipe at the center: ${context.centerRecipe}` : ""}.`,
    context.cooking ? cookingLine(context.cooking) : "",
    thread ? `Thread so far:\n${thread}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return "text" in message
    ? [{ type: "text", text: `${state}\n\nMessage: ${message.text}` }]
    : [
        { type: "text", text: `${state}\n\nMessage: the audio that follows.` },
        { type: "audio", data: message.audio, mime_type: message.mimeType },
      ];
}

/** Aujourd'hui à Paris, pour les dates relatives (« ouvert depuis hier ») : « 2026-11-18 (Wednesday) ». */
export function todayOf(at: number): string {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(at));
  const weekday = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    weekday: "long",
  }).format(new Date(at));
  return `${date} (${weekday})`;
}

/** La cuisine en cours, pour une commande ou une question du moment (D-085, D-128). */
function cookingLine(c: CookingContext): string {
  return [
    `Cooking now: ${c.title} (${c.recipe}${c.assembly ? ", a quick meal assembled from products" : ""}).`,
    c.ending
      ? "The end screen is open: they set the leftovers and finish."
      : `Step ${c.step}/${c.steps}: ${c.text}${c.fromProduct ? ` (from ${c.fromProduct})` : ""}.`,
    c.timers.length
      ? `Timers: ${c.timers.map((t) => `${t.tag} ${t.left} left${t.step === null ? "" : ` (step ${t.step})`}`).join(", ")}.`
      : "No timer running.",
  ].join(" ");
}
