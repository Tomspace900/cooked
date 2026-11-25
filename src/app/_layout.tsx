import { Stack } from "expo-router";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DataProvider } from "@/data/DataProvider";
import { MotionProvider } from "@/engine/motion/MotionProvider";
import { silenceRinging, useTimerAlarms } from "@/features/cook/useTimerAlarms";
import { SessionGate } from "@/features/session/SessionGate";

/** Dernier filet : une erreur de rendu hors des écrans (session, fournisseurs) ne ferme pas l'app. */
export { TroubleScreen as ErrorBoundary } from "@/features/trouble/TroubleScreen";

/** Les transitions entre écrans sont faites maison (portail, feuille) : la pile n'anime rien (D-002). */
/** Les alarmes des minuteurs vivent avec l'app, sur tous les écrans (D-127). Ne dessine rien. */
function TimerAlarms() {
  useTimerAlarms();
  return null;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView
      style={styles.root}
      // N'importe quel toucher fait taire une alarme qui sonne (D-127).
      onTouchStart={() => {
        silenceRinging();
      }}
    >
      <DataProvider>
        <MotionProvider>
          <SessionGate>
            <TimerAlarms />
            <Stack
              screenOptions={{
                headerShown: false,
                animation: "none",
                contentStyle: styles.content,
              }}
            />
          </SessionGate>
        </MotionProvider>
      </DataProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { backgroundColor: "transparent" },
});
