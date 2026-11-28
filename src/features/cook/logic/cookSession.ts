import type { Recipe, RecipeStep } from "@/data/recipes";
import {
  type Schedule,
  type ScheduledTimer,
  schedule,
  timerEnd,
} from "./schedule";

/**
 * La séance de cuisine (D-122, D-127) : une seule à la fois, sur le téléphone seul (MMKV), elle survit à l'app
 * tuée. Une suite d'actions pures ; l'app les exécute, que la commande vienne d'un geste ou de l'agent (D-128).
 * Une action refusée rend `null` : l'app fait frémir le minuteur, avec une vibration, sans texte (D-123).
 */

/** Une étape de la séance ; celle d'un assemblage garde le produit dont elle vient (D-140). */
export type CookStep = RecipeStep & { fromProduct?: string };

/** Le plat cuisiné, copié au lancement : une correction remplace sa copie des étapes (D-128). */
export type CookDish = Omit<Recipe, "steps" | "updatedAt" | "lastCookedAt"> & {
  steps: CookStep[];
};

export type SessionTimer = ScheduledTimer & {
  /** Unique dans la séance : la notification le retrouve. */
  id: string;
  /** Son étape ; `null` quand une correction l'a fait disparaître : il tourne jusqu'au bout tel quel. */
  step: number | null;
  /** Le nom du minuteur (« riz ») au lancement, pour le retrouver après une correction. */
  tag: string;
  /** L'alarme touchée (D-127) : le minuteur est fini pour de bon. */
  acknowledgedAt?: number;
};

export type CookSession = {
  dish: CookDish;
  /** Le nombre de repas, figé au lancement (D-124). */
  meals: number;
  t0: number;
  current: number;
  /** L'écran de fin est ouvert (D-133). */
  ending: boolean;
  /** Quand une étape sans minuteur a été ouverte, par numéro d'étape. */
  entered: Record<number, number>;
  timers: SessionTimer[];
  /** La dernière action : une séance sans minuteur en cours et sans action depuis 12 h est oubliée. */
  touchedAt: number;
};

/** Une séance laissée ouverte un soir ne bloque pas le plat du lendemain. */
export const FORGET_AFTER_MS = 12 * 60 * 60 * 1000;
const MINUTE_SEC = 60;

const stepAt = (session: CookSession, index: number) =>
  session.dish.steps[index];

/** Le minuteur d'une étape, s'il a été lancé. */
export function timerOf(
  session: CookSession,
  step: number,
): SessionTimer | undefined {
  return session.timers.find((timer) => timer.step === step);
}

/** Il compte encore : ni arrêté, ni son alarme touchée (une alarme qui sonne compte, D-127). */
export function isActive(timer: SessionTimer): boolean {
  return timer.stoppedAt === undefined && timer.acknowledgedAt === undefined;
}

/** Il tourne : actif, et pas encore fini. */
export function isRunning(timer: SessionTimer, now: number): boolean {
  return isActive(timer) && timerEnd(timer) > now;
}

/** Il sonne : actif, et fini. */
export function isRinging(timer: SessionTimer, now: number): boolean {
  return isActive(timer) && timerEnd(timer) <= now;
}

/** Un minuteur tourne ou sonne : changer de plat est refusé (D-122). */
export function hasActiveTimer(session: CookSession): boolean {
  return session.timers.some(isActive);
}

/** Le temps restant d'un minuteur, en secondes entières, jamais négatif. */
export function remainingSec(timer: SessionTimer, now: number): number {
  return Math.max(0, Math.ceil((timerEnd(timer) - now) / 1000));
}

/** Oubliée : aucun minuteur actif, et rien depuis 12 h. */
export function isStale(session: CookSession, now: number): boolean {
  return !hasActiveTimer(session) && now - session.touchedAt > FORGET_AFTER_MS;
}

/** Ouvre une étape : une étape sans minuteur note son ouverture, la première fois. */
function enter(session: CookSession, index: number, now: number): CookSession {
  const step = stepAt(session, index);
  const opened =
    step && step.timerSec === 0 && session.entered[index] === undefined
      ? { ...session.entered, [index]: now }
      : session.entered;
  return { ...session, current: index, entered: opened, touchedAt: now };
}

/**
 * Corrige le nombre de repas d'une séance lancée (D-154 ; D-124 le figeait) : un mauvais nombre au départ se règle
 * sur le plat. Les quantités suivent, les temps jamais.
 */
export function setMeals(
  session: CookSession,
  meals: number,
  now: number,
): CookSession {
  return { ...session, meals, touchedAt: now };
}

/** La cuisine ouverte compte comme un geste : le plan se recale sur maintenant (D-155). */
export function touch(session: CookSession, now: number): CookSession {
  return { ...session, touchedAt: now };
}

/** Lance la cuisine d'un plat pour `meals` repas. */
export function startSession(
  dish: CookDish,
  meals: number,
  now: number,
): CookSession {
  return enter(
    {
      dish,
      meals,
      t0: now,
      current: 0,
      ending: false,
      entered: {},
      timers: [],
      touchedAt: now,
    },
    0,
    now,
  );
}

/** ← : l'étape suivante ; sur la dernière, l'écran de fin (D-133). Refusé sur l'écran de fin. */
export function nextStep(
  session: CookSession,
  now: number,
): CookSession | null {
  if (session.ending) return null;
  if (session.current >= session.dish.steps.length - 1)
    return { ...session, ending: true, touchedAt: now };
  return enter(session, session.current + 1, now);
}

/** → : l'étape précédente ; depuis l'écran de fin, la dernière étape. Refusé sur la première. */
export function previousStep(
  session: CookSession,
  now: number,
): CookSession | null {
  if (session.ending) return { ...session, ending: false, touchedAt: now };
  if (session.current === 0) return null;
  return enter(session, session.current - 1, now);
}

/** Va à une étape (la notification d'un minuteur ramène sur la sienne, D-127). */
export function goToStep(
  session: CookSession,
  index: number,
  now: number,
): CookSession {
  const clamped = Math.min(Math.max(0, index), session.dish.steps.length - 1);
  return { ...enter(session, clamped, now), ending: false };
}

/**
 * Toucher : lance le minuteur de l'étape (D-123). Refusé sur une étape sans minuteur, ou quand le sien compte
 * encore ; un minuteur arrêté ou fini se relance depuis le début.
 */
export function startTimer(
  session: CookSession,
  now: number,
): CookSession | null {
  const step = stepAt(session, session.current);
  if (!step || step.timerSec === 0 || session.ending) return null;
  const existing = timerOf(session, session.current);
  if (existing && isActive(existing)) return null;
  const timer: SessionTimer = {
    id: `${session.t0}-${session.current}-${now}`,
    step: session.current,
    tag: step.timerTag,
    start: now,
    durationSec: step.timerSec,
    addedSec: 0,
  };
  return {
    ...session,
    timers: [
      ...session.timers.filter((t) => t.step !== session.current),
      timer,
    ],
    touchedAt: now,
  };
}

function withTimer(
  session: CookSession,
  id: string,
  change: (timer: SessionTimer) => SessionTimer,
  now: number,
): CookSession {
  return {
    ...session,
    timers: session.timers.map((timer) =>
      timer.id === id ? change(timer) : timer,
    ),
    touchedAt: now,
  };
}

/** Le minuteur de l'étape à l'écran, s'il tourne. */
function runningHere(
  session: CookSession,
  now: number,
): SessionTimer | undefined {
  const timer = timerOf(session, session.current);
  return timer && !session.ending && isRunning(timer, now) ? timer : undefined;
}

/** ↑ : +1 min au minuteur de l'étape (D-123). Refusé s'il ne tourne pas. */
export function addMinute(
  session: CookSession,
  now: number,
): CookSession | null {
  const timer = runningHere(session, now);
  if (!timer) return null;
  return withTimer(
    session,
    timer.id,
    (t) => ({ ...t, addedSec: t.addedSec + MINUTE_SEC }),
    now,
  );
}

/** Maintenir 800 ms : arrête le minuteur de l'étape (D-123). Refusé s'il ne tourne pas. */
export function stopTimer(
  session: CookSession,
  now: number,
): CookSession | null {
  const timer = runningHere(session, now);
  if (!timer) return null;
  return withTimer(session, timer.id, (t) => ({ ...t, stoppedAt: now }), now);
}

/**
 * La goutte de retour après un arrêt (D-123, D-082) : le minuteur repart là où il en était. Son départ glisse du
 * temps passé à l'arrêt (10 s au plus), pour garder le temps qui lui restait.
 */
export function resumeTimer(
  session: CookSession,
  id: string,
  now: number,
): CookSession | null {
  const timer = session.timers.find((t) => t.id === id);
  if (!timer || timer.stoppedAt === undefined) return null;
  const paused = now - timer.stoppedAt;
  return withTimer(
    session,
    id,
    ({ stoppedAt, ...t }) => ({ ...t, start: t.start + paused }),
    now,
  );
}

/** L'alarme touchée : elle se tait, le minuteur est fini (D-127). */
export function acknowledge(
  session: CookSession,
  id: string,
  now: number,
): CookSession {
  return withTimer(session, id, (t) => ({ ...t, acknowledgedAt: now }), now);
}

/**
 * La recette corrigée pendant la cuisine (D-128) : la séance prend la nouvelle copie des étapes. Les minuteurs
 * suivent leur étape par son numéro si le nombre d'étapes n'a pas changé, sinon par leur nom ; un minuteur dont
 * l'étape a disparu tourne jusqu'au bout tel quel. Un minuteur qui suit son étape prend sa nouvelle durée, sans
 * perdre les minutes ajoutées : sa fin se recale.
 */
export function applyCorrection(
  session: CookSession,
  steps: readonly CookStep[],
  now: number,
): CookSession {
  const sameShape = steps.length === session.dish.steps.length;
  const timers = session.timers.map((timer): SessionTimer => {
    const index = sameShape
      ? timer.step
      : steps.findIndex(
          (step) => step.timerSec > 0 && step.timerTag === timer.tag,
        );
    const step = index === null || index < 0 ? undefined : steps[index];
    if (!step || step.timerSec === 0) return { ...timer, step: null };
    return { ...timer, step: index, durationSec: step.timerSec };
  });
  return {
    ...session,
    dish: { ...session.dish, steps: [...steps] },
    current: Math.min(session.current, steps.length - 1),
    timers,
    touchedAt: now,
  };
}

/**
 * Le plan recalé de la séance (D-121) : départs, fins, prêt vers et retard. Les barres de la partition le
 * calculent au dernier geste (`touchedAt`, D-155) : elles ne bougent pas d'elles-mêmes entre deux gestes, seule la
 * tête de lecture avance ; « prêt vers » le calcule à l'heure. Un minuteur arrêté est annulé (D-153) :
 * le plan l'oublie, son étape reste à faire, comme si on ne l'avait pas lancé.
 */
export function sessionSchedule(session: CookSession, now: number): Schedule {
  const timers: Record<number, ScheduledTimer> = {};
  session.timers.forEach((timer) => {
    if (timer.step !== null && timer.stoppedAt === undefined)
      timers[timer.step] = timer;
  });
  return schedule(
    session.dish.steps,
    session.t0,
    timers,
    session.entered,
    session.current,
    now,
  );
}
