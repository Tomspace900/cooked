import { useRouter } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";
import { MOTION, TIMER_ALARM } from "@/design/tokens";
import {
  cancelAlarm,
  onAlarmOpened,
  prepareTimerAlarms,
  scheduleAlarm,
  scheduledAlarms,
  startRinging,
  stopRinging,
} from "@/engine/timerAlarms";
import { useLocale } from "@/i18n/useLocale";
import { cookSessionStore, useCookSession } from "./cookSessionStore";
import { alarmPlan, ringingTimers, vibratingTimers } from "./logic/alarmPlan";
import { acknowledge, hasActiveTimer } from "./logic/cookSession";
import { useNow } from "./useNow";

/**
 * Exception d'architecture : l'heure du dernier toucher qui a fait taire une alarme, au niveau du module. Le
 * toucher qui fait taire l'alarme ne lance pas le minuteur de l'étape à l'écran (bilan de la Phase 4).
 */
let silencedAt = 0;

/** Un toucher a fait taire une alarme depuis `since` (ms epoch). */
export function silencedSince(since: number): boolean {
  return silencedAt >= since;
}

/** Fait taire les alarmes qui sonnent : n'importe quel toucher dans l'app (D-127). Rend vrai s'il y en avait. */
export function silenceRinging(): boolean {
  const session = cookSessionStore.get();
  const now = Date.now();
  const ringing = ringingTimers(session, now);
  if (!session || !ringing.length) return false;
  silencedAt = now;
  cookSessionStore.set(
    ringing.reduce((s, timer) => acknowledge(s, timer.id, now), session),
  );
  return true;
}

/**
 * Les alarmes des minuteurs, pour toute l'app (D-127, D-148) : le système garde une alarme par minuteur qui
 * tourne, recalée à chaque action ; au premier plan, une alarme qui sonne vibre jusqu'au toucher ; toucher la
 * notification ramène la cuisine sur l'étape de son minuteur.
 */
export function useTimerAlarms(): void {
  const router = useRouter();
  const { t } = useLocale();
  const session = useCookSession();
  const active = !!session && hasActiveTimer(session);
  const now = useNow(MOTION.dur.cookTick, active);

  useEffect(() => {
    void prepareTimerAlarms(t("cook.alarm.channel"));
  }, [t]);

  // Le système suit la séance : ce qui tourne est programmé, le reste annulé.
  useEffect(() => {
    let stale = false;
    void scheduledAlarms().then(async (scheduled) => {
      if (stale) return;
      const plan = alarmPlan(session, scheduled, Date.now());
      await Promise.all(plan.cancel.map((id) => cancelAlarm(id)));
      await Promise.all(
        plan.schedule.map((alarm) => {
          const timer = session?.timers.find((x) => x.id === alarm.id);
          return scheduleAlarm({
            ...alarm,
            title: session?.dish.short ?? "",
            body: t("cook.alarm.body", { tag: timer?.tag ?? "" }),
            step: timer?.step ?? null,
          });
        }),
      );
    });
    return () => {
      stale = true;
    };
  }, [session, t]);

  // Au premier plan, l'alarme vibre jusqu'au toucher, dix minutes au plus après sa fin.
  const ringing = vibratingTimers(session, now, TIMER_ALARM.ringMs).length > 0;
  useEffect(() => {
    if (!ringing || AppState.currentState !== "active") return;
    startRinging();
    return stopRinging;
  }, [ringing]);

  // Toucher la notification : l'alarme se tait, la cuisine s'ouvre sur l'étape de son minuteur.
  useEffect(
    () =>
      onAlarmOpened(({ timerId, step }) => {
        const current = cookSessionStore.get();
        if (!current) return;
        cookSessionStore.set(acknowledge(current, timerId, Date.now()));
        router.push(step === null ? "/cook" : `/cook?step=${step}`);
      }),
    [router],
  );
}
