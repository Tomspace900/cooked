import { useLocalSearchParams } from "expo-router";
import { CookScreen } from "@/features/cook/CookScreen";

export { TroubleScreen as ErrorBoundary } from "@/features/trouble/TroubleScreen";

/** La cuisine (D-121) ; `step` : la notification d'un minuteur ramène sur son étape (D-127). */
export default function CookRoute() {
  const params = useLocalSearchParams<{ step?: string }>();
  const step = params.step === undefined ? undefined : Number(params.step);
  return (
    <CookScreen
      step={step !== undefined && Number.isInteger(step) ? step : undefined}
    />
  );
}
