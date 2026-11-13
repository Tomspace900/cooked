import { useLocalSearchParams } from "expo-router";
import { parseHour } from "@/features/dev/params";
import { DishPlaceholder } from "@/features/dish/DishPlaceholder";

export { TroubleScreen as ErrorBoundary } from "@/features/trouble/TroubleScreen";

export default function DishRoute() {
  const params = useLocalSearchParams<{ hour?: string }>();
  return <DishPlaceholder hour={parseHour(params.hour)} />;
}
