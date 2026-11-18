import { makeMutable, withTiming } from "react-native-reanimated";
import { MOTION, VOICE } from "@/design/tokens";

/**
 * Le niveau de la voix pendant l'écoute (0..1) : le bord de l'agent ondule avec lui (maquette 03, D-091).
 *
 * Exception d'architecture : une valeur partagée au niveau du module, lue par la toile de l'écran qui écoute ;
 * le micro (`useAgent`) la pose sans passer par un état React à chaque événement.
 */
export const voiceLevel = makeMutable(0);

/** Le niveau d'Android (dB, de -2 à 10) ramené à 0..1 ; `null` : l'écoute s'arrête. */
export function setVoiceLevel(db: number | null) {
  const level =
    db === null
      ? 0
      : Math.max(
          0,
          Math.min(1, (db - VOICE.quiet) / (VOICE.loud - VOICE.quiet)),
        );
  voiceLevel.value = withTiming(level, { duration: MOTION.dur.voiceLevel });
}
