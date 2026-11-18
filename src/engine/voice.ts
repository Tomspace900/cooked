import { File } from "expo-file-system";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";
import { useRef } from "react";

/** La reconnaissance sur l'appareil des Pixel (Android System Intelligence, celle de la saisie vocale de Gboard). */
const PIXEL_SERVICE = "com.google.android.as";
/** Les langues dont le pack est installé pour elle, relues à chaque écoute pour la suivante. */
let pixelLocales: string[] = [];

function checkPixel() {
  if (
    !ExpoSpeechRecognitionModule.getSpeechRecognitionServices().includes(
      PIXEL_SERVICE,
    )
  )
    return;
  ExpoSpeechRecognitionModule.getSupportedLocales({
    androidRecognitionServicePackage: PIXEL_SERVICE,
  }).then(
    (found) => {
      pixelLocales = found.installedLocales;
    },
    () => undefined,
  );
}
checkPixel();

/**
 * Le micro du téléphone (D-087) : la reconnaissance d'Android affiche les mots partiels, en même temps elle
 * enregistre l'audio brut, qui part au modèle. La transcription du téléphone ne sert jamais d'entrée au modèle,
 * seulement à l'affichage et au pré-filtre (« oui », « annule », D-095).
 */
export const voiceDevice = {
  /** La reconnaissance et l'enregistrement sont possibles sur ce téléphone. */
  supported(): boolean {
    return (
      ExpoSpeechRecognitionModule.isRecognitionAvailable() &&
      ExpoSpeechRecognitionModule.supportsRecording()
    );
  },
  /** La permission du micro, demandée au premier maintien. */
  async allowed(): Promise<boolean> {
    return (await ExpoSpeechRecognitionModule.requestPermissionsAsync())
      .granted;
  },
  /**
   * `fr-FR` ou `en-US` selon la langue de Cooked (D-087). La reconnaissance sur l'appareil du Pixel, plus fidèle,
   * seulement quand le pack de la langue y est installé : sans lui, elle échouait au premier essai et sa reprise
   * coupait l'écoute (2026-11-18). Sinon, le service de Google du téléphone.
   */
  start(locale: "fr" | "en") {
    const lang = locale === "fr" ? "fr-FR" : "en-US";
    const onDevice = pixelLocales.includes(lang);
    checkPixel();
    ExpoSpeechRecognitionModule.start({
      lang,
      ...(onDevice
        ? {
            androidRecognitionServicePackage: PIXEL_SERVICE,
            addsPunctuation: true,
          }
        : {}),
      interimResults: true,
      continuous: true,
      recordingOptions: { persist: true },
      volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
    });
  },
  /** Fin de l'écoute : la transcription finale, puis le fichier audio (`audioend`). */
  stop() {
    ExpoSpeechRecognitionModule.stop();
  },
  /** Annuler : rien ne part. */
  abort() {
    ExpoSpeechRecognitionModule.abort();
  },
  /** L'audio enregistré, en base64 ; le fichier local est supprimé ensuite (D-087). */
  async take(uri: string): Promise<string> {
    const file = new File(uri);
    const data = await file.base64();
    file.delete();
    return data;
  },
  /** Un enregistrement annulé : le fichier part sans être lu. */
  drop(uri: string) {
    try {
      new File(uri).delete();
    } catch {
      // Déjà parti : rien à faire.
    }
  },
};

export type VoiceHandlers = {
  /** Les mots reconnus jusqu'ici, finaux et partiels mis bout à bout. */
  onWords: (text: string) => void;
  /** Le niveau de la voix (dB d'Android, de -2 à 10). */
  onLevel: (level: number) => void;
  /** Le fichier audio, à la fin de l'écoute (`null` sans enregistrement). */
  onAudio: (uri: string | null) => void;
  onError: (code: string) => void;
};

/** Relie les événements du micro à l'écran qui écoute. */
export function useVoiceEvents(handlers: VoiceHandlers) {
  const ref = useRef(handlers);
  ref.current = handlers;
  const finals = useRef("");
  useSpeechRecognitionEvent("start", () => {
    finals.current = "";
  });
  useSpeechRecognitionEvent("result", (event) => {
    const text = event.results[0]?.transcript ?? "";
    if (event.isFinal) {
      finals.current = `${finals.current} ${text}`.trim();
      ref.current.onWords(finals.current);
    } else ref.current.onWords(`${finals.current} ${text}`.trim());
  });
  useSpeechRecognitionEvent("volumechange", (event) => {
    ref.current.onLevel(event.value);
  });
  useSpeechRecognitionEvent("audioend", (event) => {
    ref.current.onAudio(event.uri);
  });
  useSpeechRecognitionEvent("error", (event) => {
    ref.current.onError(event.error);
  });
}
