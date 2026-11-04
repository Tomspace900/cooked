import { Stack } from "expo-router";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { MotionProvider } from "@/engine/motion/MotionProvider";

/** Les transitions entre écrans sont faites maison (portail, feuille) : la pile n'anime rien (D-002). */
export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <MotionProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "none",
            contentStyle: styles.content,
          }}
        />
      </MotionProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { backgroundColor: "transparent" },
});
