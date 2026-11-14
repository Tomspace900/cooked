import { useCallback, useEffect, useRef, useState } from "react";
import { decimalHour } from "@/design/light";
import { DISH } from "@/design/tokens";
import { glideHour, returnDue, scrubHour } from "./logic/hourScrub";

export type HourScrub = {
  /** L'heure simulée, ou `null` à l'heure réelle. */
  hour: number | null;
  begin: (currentHour: number) => void;
  move: (dxFrame: number) => void;
  /** Mettre l'heure (TalkBack). */
  set: (hour: number) => void;
  /** N'importe quel toucher sur le plat : le compte des 30 s repart. */
  touch: () => void;
  /** Revenir à l'heure réelle en glissant (toucher l'heure, 30 s sans toucher). */
  glideBack: () => void;
  /** Revenir tout de suite, sans glisser (on quitte le plat). */
  reset: () => void;
};

/**
 * L'heure du plat qu'on fait glisser (D-058). Exception d'architecture : une boucle `requestAnimationFrame` côté
 * React pour le retour, une seconde au plus, parce que la lumière, le moment et le deck se calculent ici, pas en
 * worklet ; le reste du temps, rien ne tourne.
 */
export function useHourScrub(): HourScrub {
  const [hour, setHour] = useState<number | null>(null);
  const start = useRef(0);
  const lastTouch = useRef(0);
  const current = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frame = useRef<number | null>(null);
  current.current = hour;

  const stopGlide = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  const glideBack = useCallback(() => {
    const from = current.current;
    if (from === null || frame.current !== null) return;
    const startedAt = Date.now();
    const step = () => {
      const t = (Date.now() - startedAt) / DISH.scrub.glideMs;
      if (t >= 1) {
        frame.current = null;
        setHour(null);
        return;
      }
      setHour(glideHour(from, decimalHour(new Date()), t));
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  const arm = useCallback(() => {
    lastTouch.current = Date.now();
    if (timer.current) clearTimeout(timer.current);
    if (current.current === null) return;
    timer.current = setTimeout(() => {
      if (returnDue(lastTouch.current, Date.now())) glideBack();
    }, DISH.scrub.returnMs);
  }, [glideBack]);

  const begin = useCallback(
    (currentHour: number) => {
      stopGlide();
      start.current = currentHour;
    },
    [stopGlide],
  );
  const move = useCallback(
    (dxFrame: number) => setHour(scrubHour(start.current, dxFrame)),
    [],
  );
  const set = useCallback(
    (next: number) => {
      stopGlide();
      setHour(next);
    },
    [stopGlide],
  );
  const reset = useCallback(() => {
    stopGlide();
    if (timer.current) clearTimeout(timer.current);
    setHour(null);
  }, [stopGlide]);

  // Chaque nouvelle heure simulée relance le compte des 30 s.
  useEffect(() => {
    if (hour !== null && frame.current === null) arm();
  }, [hour, arm]);
  useEffect(
    () => () => {
      stopGlide();
      if (timer.current) clearTimeout(timer.current);
    },
    [stopGlide],
  );

  return { hour, begin, move, set, touch: arm, glideBack, reset };
}
