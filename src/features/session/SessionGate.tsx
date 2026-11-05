import type { ReactNode } from "react";
import { View } from "react-native";
import { useSession } from "@/data/session";
import { SignInScreen } from "./SignInScreen";

/**
 * Rien de l'app sans session (D-006). Pendant la lecture de la session gardée, un écran vide plutôt qu'un
 * écran de connexion qui clignoterait.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const { status } = useSession();
  if (status === "signedIn") return children;
  if (status === "signedOut") return <SignInScreen />;
  return <View style={{ flex: 1 }} />;
}
