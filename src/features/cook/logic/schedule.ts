/**
 * Le chef d'orchestre (handoff/docs/07 §1) : recale le plan d'une cuisine sur ce qui a vraiment démarré. Le retard
 * d'une étape se reporte sur toute la suite, et « prêt vers » se recalcule. Pur et déterministe : aucun minuteur
 * ne dépend du modèle (D-128). Temps en ms epoch.
 *
 * Écarts avec la maquette, voulus (bilan de décision de la Phase 4) :
 * - un minuteur arrêté reste connu : son départ fait toujours foi, et sa fin devient l'arrêt (la séance, elle, ne
 *   lui passe plus ses minuteurs arrêtés : arrêter annule, D-153) ;
 * - un minuteur garde sa durée (celle de la recette quand il tourne, recalée par une correction) et les minutes
 *   ajoutées à part : sa fin est `start + durationSec + addedSec` ;
 * - le nombre de repas ne touche jamais les temps (D-124).
 */

/** Ce que le chef d'orchestre lit d'une étape. */
export type PlanStep = {
  plannedStartSec: number;
  workSec: number;
  timerSec: number;
};

/** Ce qui a vraiment démarré : un minuteur lancé, avec sa durée du moment. */
export type ScheduledTimer = {
  start: number;
  durationSec: number;
  addedSec: number;
  /** Arrêté avant sa fin (maintenir 800 ms, D-123). */
  stoppedAt?: number;
};

export type Schedule = {
  /** Le départ recalé de chaque étape. */
  starts: number[];
  /** Sa fin recalée. */
  ends: number[];
  /** Prêt vers : la plus tardive des fins. */
  ready: number;
  /** Le retard sur le plan de départ (négatif : en avance). */
  delay: number;
};

/** La fin d'un minuteur : son arrêt, sinon son départ plus sa durée et les minutes ajoutées. */
export function timerEnd(timer: ScheduledTimer): number {
  return (
    timer.stoppedAt ?? timer.start + (timer.durationSec + timer.addedSec) * 1000
  );
}

/**
 * `timers` et `entered` sont rangés par numéro d'étape ; `entered` dit quand une étape sans minuteur a été ouverte.
 * `cur` est l'étape à l'écran : ni elle ni les suivantes, pas encore démarrées, ne peuvent commencer dans le passé.
 */
export function schedule(
  steps: readonly PlanStep[],
  t0: number,
  timers: Readonly<Record<number, ScheduledTimer>>,
  entered: Readonly<Record<number, number>>,
  cur: number,
  now: number,
): Schedule {
  let carry = 0;
  const starts: number[] = [];
  const ends: number[] = [];
  steps.forEach((step, i) => {
    const planned = t0 + step.plannedStartSec * 1000;
    const timer = step.timerSec > 0 ? timers[i] : undefined;
    const real = timer ? timer.start : (entered[i] ?? null);
    let start: number;
    if (real !== null) {
      // Ce qui a démarré fait foi.
      start = real;
      carry = start - planned;
    } else if (i >= cur) {
      // L'étape en cours et celles d'après ne peuvent pas être dans le passé : une séance reprise longtemps après
      // (bilan de la Phase 4, deuxième essai) se recale sur maintenant, et le futur hérite du retard.
      start = Math.max(planned + carry, now);
      carry = start - planned;
    } else start = planned + carry; // Une étape passée sans départ connu garde le retard d'alors.
    const end = timer
      ? Math.max(start + step.workSec * 1000, timerEnd(timer))
      : start + Math.max(step.workSec, step.timerSec) * 1000;
    starts.push(start);
    ends.push(end);
  });
  const ready = Math.max(t0, ...ends);
  const plannedReady =
    t0 +
    steps.reduce(
      (latest, step) =>
        Math.max(
          latest,
          step.plannedStartSec + Math.max(step.workSec, step.timerSec),
        ),
      0,
    ) *
      1000;
  return { starts, ends, ready, delay: ready - plannedReady };
}
