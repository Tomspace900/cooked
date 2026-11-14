import { useLocalSearchParams } from "expo-router";
import { parseHour } from "@/features/dev/params";
import { DishScreen } from "@/features/dish/DishScreen";

export { TroubleScreen as ErrorBoundary } from "@/features/trouble/TroubleScreen";

export default function DishRoute() {
  const params = useLocalSearchParams<{ hour?: string }>();
  return <DishScreen hour={parseHour(params.hour)} />;
}
