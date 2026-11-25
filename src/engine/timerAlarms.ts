import * as Notifications from "expo-notifications";
import { Vibration } from "react-native";
import { TIMER_ALARM } from "@/design/tokens";

/**
 * Les alarmes des minuteurs (D-127, D-148) : une notification locale programmée à la fin de chaque minuteur, à
 * l'heure exacte (`setAlarmClock`), sur un canal en usage audio « alarme » qui passe le silencieux et Ne pas
 * déranger (accès accordé par Thomas dans Android). Elle sonne une fois ; au premier plan, l'app vibre jusqu'au
 * toucher. Le son répété et l'écran plein verrouillé attendent un module natif (D-148).
 *
 * L'identifiant du canal porte une version : le son d'un canal ne change plus après sa création (D-117 créera un v2).
 */
export const TIMER_CHANNEL = "cook-timers-v1";

export type AlarmRequest = {
  /** L'identifiant du minuteur : celui de la notification. */
  id: string;
  /** Sa fin, ms epoch. */
  at: number;
  title: string;
  body: string;
  /** L'étape où la notification ramène. */
  step: number | null;
};

export type ScheduledAlarm = { id: string; at: number };

let prepared = false;

/** Le canal et l'affichage au premier plan, une fois par lancement. */
export async function prepareTimerAlarms(channelName: string): Promise<void> {
  if (prepared) return;
  prepared = true;
  // Au premier plan, l'app montre elle-même l'alarme (bandeau, vibration) : la notification sonne sans bannière.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: false,
      shouldShowList: true,
    }),
  });
  await Notifications.setNotificationChannelAsync(TIMER_CHANNEL, {
    name: channelName,
    importance: Notifications.AndroidImportance.MAX,
    sound: "default",
    audioAttributes: {
      usage: Notifications.AndroidAudioUsage.ALARM,
      contentType: Notifications.AndroidAudioContentType.SONIFICATION,
    },
    bypassDnd: true,
    enableVibrate: true,
    vibrationPattern: [...TIMER_ALARM.vibration],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

/** La permission des notifications, demandée au premier minuteur lancé. */
export async function askAlarmPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Les alarmes encore à venir, telles que le système les garde (elles survivent à l'app tuée). */
export async function scheduledAlarms(): Promise<ScheduledAlarm[]> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all.flatMap((request) => {
    const at = request.content.data?.at;
    return typeof at === "number" ? [{ id: request.identifier, at }] : [];
  });
}

export async function scheduleAlarm(alarm: AlarmRequest): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: alarm.id,
    content: {
      title: alarm.title,
      body: alarm.body,
      data: { timerId: alarm.id, step: alarm.step, at: alarm.at },
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: alarm.at,
      channelId: TIMER_CHANNEL,
      delivery: "alarmClock",
    },
  });
}

/** Annule l'alarme à venir et retire celle qui a déjà sonné. */
export async function cancelAlarm(id: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(id);
  await Notifications.dismissNotificationAsync(id);
}

/**
 * Toucher la notification : l'app reçoit le minuteur et son étape (D-127), y compris quand elle a été lancée par
 * ce toucher. Rend de quoi se désabonner.
 */
export function onAlarmOpened(
  open: (alarm: { timerId: string; step: number | null }) => void,
): () => void {
  const read = (response: Notifications.NotificationResponse | null) => {
    const data = response?.notification.request.content.data;
    if (!data || typeof data.timerId !== "string") return;
    open({
      timerId: data.timerId,
      step: typeof data.step === "number" ? data.step : null,
    });
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    read(last);
    Notifications.clearLastNotificationResponse();
  }
  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      read(response);
      Notifications.clearLastNotificationResponse();
    },
  );
  return () => subscription.remove();
}

/** Au premier plan, une alarme vibre jusqu'au toucher (D-127). */
export function startRinging(): void {
  Vibration.vibrate([...TIMER_ALARM.vibration], true);
}

export function stopRinging(): void {
  Vibration.cancel();
}
