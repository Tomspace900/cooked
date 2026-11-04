import { useLocalSearchParams } from "expo-router";
import { BenchScreen } from "@/features/bench/BenchScreen";
import { parseHour } from "@/features/dev/params";

/**
 * Écran-banc de la Phase 0. Paramètres de mesure (mode développeur, via `adb shell am start -d`) :
 * `hour=19.75`, `loops=off`, `blur=1`, `page=store`.
 */
export default function BenchRoute() {
  const params = useLocalSearchParams<{
    hour?: string;
    loops?: string;
    blur?: string;
    page?: string;
  }>();
  return (
    <BenchScreen
      options={{
        hour: parseHour(params.hour),
        idleLoops: params.loops !== "off",
        bandBlur: params.blur === "1",
        page: params.page === "store" ? 1 : 0,
      }}
    />
  );
}
