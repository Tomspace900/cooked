import type { Product } from "@/data/products";
import { normalize } from "@/features/fridge/logic/matcher";

/**
 * Le pré-filtre local (D-084, D-093) : ce que l'app comprend seule, sans appeler le modèle. Fonction pure, en
 * français et en anglais. Il lit aussi la transcription du téléphone pour la voix (D-095).
 */
export type Prefiltered =
  | { kind: "empty" }
  /** « oui », « vas-y » : seulement quand une goutte de confirmation attend (D-081). */
  | { kind: "yes" }
  /** « non », « garde » : seulement quand une goutte de confirmation attend. */
  | { kind: "no" }
  /** « annule » : seulement tant que la goutte de retour est là (D-082). */
  | { kind: "undo" }
  /** Une des réponses proposées par la question en attente, reconnue avant tout produit (D-093). */
  | { kind: "answer"; option: string }
  /** Un produit connu seul : il s'ajoute là où tu es, comme aujourd'hui. */
  | { kind: "product"; product: Product }
  /** Un seul mot inconnu, hors des mots-outils : il devient un produit (D-086). */
  | { kind: "unknownWord"; text: string }
  /** Tout le reste part au modèle ; hors ligne, la phrase est refusée et reste dans le champ. */
  | { kind: "sentence"; text: string };

export type PrefilterContext = {
  catalog: readonly Product[];
  /** Une goutte de confirmation attend son geste. */
  confirming: boolean;
  /** La goutte de retour est là. */
  undoable: boolean;
  /** Les réponses proposées par la question de l'agent qui attend, sinon rien. */
  options: readonly string[] | null;
};

/** Sans casse, sans accents, sans ponctuation de bord ni espaces doublés. */
function clean(text: string): string {
  return normalize(text)
    .replace(/[.!?,;:…«»"]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const YES = [
  "oui",
  "ouais",
  "vas-y",
  "vas y",
  "ok",
  "d'accord",
  "d’accord",
  "supprime",
  "yes",
  "yep",
  "sure",
  "go",
  "go ahead",
  "do it",
  "delete it",
];
const NO = [
  "non",
  "nan",
  "garde",
  "garde-le",
  "garde la",
  "garde-la",
  "laisse",
  "no",
  "nope",
  "keep",
  "keep it",
];
const UNDO = [
  "annule",
  "annuler",
  "annule ca",
  "annule tout",
  "laisse tomber",
  "undo",
  "cancel",
  "cancel that",
  "never mind",
  "nevermind",
];
/** Les mots-outils : tapés seuls, ils ne deviennent jamais un produit (D-093). */
export const STOP_WORDS = [
  "merci",
  "ok",
  "oui",
  "non",
  "salut",
  "bonjour",
  "bonsoir",
  "coucou",
  "aide",
  "stop",
  "annule",
  "test",
  "thanks",
  "thank",
  "yes",
  "no",
  "hello",
  "hi",
  "hey",
  "help",
  "cancel",
  "undo",
];

const forms = (list: readonly string[]) => list.map(clean);

/** Le produit dont un nom ou un mot-clé est exactement le texte ; plusieurs : ambigu, le modèle demandera. */
function exactProducts(text: string, catalog: readonly Product[]): Product[] {
  return catalog.filter((product) =>
    [
      product.name.fr,
      product.name.en,
      product.short?.fr ?? "",
      product.short?.en ?? "",
      ...product.keywords.fr,
      ...product.keywords.en,
    ].some((word) => word && clean(word) === text),
  );
}

export function prefilter(input: string, ctx: PrefilterContext): Prefiltered {
  const text = clean(input);
  if (!text) return { kind: "empty" };
  if (ctx.confirming && forms(YES).includes(text)) return { kind: "yes" };
  if (ctx.confirming && forms(NO).includes(text)) return { kind: "no" };
  if (ctx.undoable && forms(UNDO).includes(text)) return { kind: "undo" };
  const option = ctx.options?.find((o) => clean(o) === text);
  if (option) return { kind: "answer", option };
  const products = exactProducts(text, ctx.catalog);
  if (products.length === 1) return { kind: "product", product: products[0]! };
  if (products.length > 1) return { kind: "sentence", text: input.trim() };
  const single = !text.includes(" ");
  if (single && !forms(STOP_WORDS).includes(text))
    return { kind: "unknownWord", text: input.trim() };
  return { kind: "sentence", text: input.trim() };
}
