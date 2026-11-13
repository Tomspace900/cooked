import { Stack } from "expo-router";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DataProvider } from "@/data/DataProvider";
import { MotionProvider } from "@/engine/motion/MotionProvider";
import { SessionGate } from "@/features/session/SessionGate";

/** Dernier filet : une erreur de rendu hors des écrans (session, fournisseurs) ne ferme pas l'app. */
export { TroubleScreen as ErrorBoundary } from "@/features/trouble/TroubleScreen";

/** Les transitions entre écrans sont faites maison (portail, feuille) : la pile n'anime rien (D-002). */
export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <DataProvider>
        <MotionProvider>
          <SessionGate>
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
