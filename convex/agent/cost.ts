/**
 * Le coût des appels à l'agent et le coupe-circuit (D-008, D-079). Fonctions pures, testées en Jest.
 *
 * Tarifs de `gemini-4-hydrogen` au niveau payant, lus sur ai.google.dev/gemini-api/docs/pricing le 2026-11-18,
 * en dollars par million de jetons :
 * - entrée (texte et audio, au même prix) : 1,50 $ ;
 * - sortie, réflexion comprise : 7,50 $ ;
 * - entrée lue dans le cache implicite : 0,075 $.
 *
 * L'audio compte 32 jetons par seconde (ai.google.dev/gemini-api/docs/audio) : 10 s de voix font 320 jetons
 * d'entrée. Le comparatif de Thomas disait 25 (D-077).
 *
 * Changer de modèle (`AGENT_MODEL`) sans changer ces tarifs fausserait le compteur : ils sont à relire alors.
 */
export const PRICES_USD_PER_MILLION = {
  input: 1.5,
  cachedInput: 0.075,
  output: 7.5,
} as const;

/**
 * Un dollar compté pour un euro : le compteur surestime un peu la dépense (le dollar vaut moins d'un euro), ce
 * qui coupe l'agent un peu tôt plutôt que trop tard.
 */
export const EUR_PER_USD = 1;

/** Le plafond mensuel (D-079). `AGENT_BUDGET_EUR` sur `dev` l'abaisse pour essayer le coupe-circuit. */
export const MONTHLY_BUDGET_EUR = 10;

/** Les jetons d'un appel, tels que Gemini les compte (`usage` de l'API Interactions). */
export type Usage = {
  /** Toute l'entrée, cache et audio compris. */
  inputTokens: number;
  /** La part de l'entrée lue dans le cache implicite. */
  cachedTokens: number;
  /** La part de l'entrée qui est de l'audio. */
  audioTokens: number;
  outputTokens: number;
  thoughtTokens: number;
};

const MILLION = 1_000_000;

/** Le coût d'un appel en euros. La réflexion est facturée au prix de la sortie. */
export function costEur(usage: Usage): number {
  const cached = Math.min(usage.cachedTokens, usage.inputTokens);
  const usd =
    ((usage.inputTokens - cached) * PRICES_USD_PER_MILLION.input +
      cached * PRICES_USD_PER_MILLION.cachedInput +
      (usage.outputTokens + usage.thoughtTokens) *
        PRICES_USD_PER_MILLION.output) /
    MILLION;
  return usd * EUR_PER_USD;
}

/** Le mois d'un instant, à l'heure de Paris (« 2026-11 ») : le compteur repart le 1er à minuit. */
export function monthOf(at: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(at));
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}`;
}

/** Le plafond en vigueur : celui de l'environnement s'il est lisible, sinon 10 €. */
export function budgetOf(env: string | undefined): number {
  const value = env === undefined ? Number.NaN : Number(env);
  return Number.isFinite(value) && value >= 0 ? value : MONTHLY_BUDGET_EUR;
}

/** Le coupe-circuit : l'agent se tait dès que le mois a atteint son plafond, et revient le mois suivant. */
export function isCutOff(
  spentThisMonthEur: number,
  budgetEur: number,
): boolean {
  return spentThisMonthEur >= budgetEur;
}
