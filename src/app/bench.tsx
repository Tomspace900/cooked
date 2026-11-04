import { useLocalSearchParams } from "expo-router";
import { BenchScreen } from "@/features/bench/BenchScreen";
import { parseHour } from "@/features/dev/params";

/**
 * Écran-banc de la Phase 0. Paramètres de mesure (mode développeur, via `adb shell am start -d`) :
 * `hour=19.75`, `loops=on|off|motion` (par défaut : motion, D-023), `blur=1`, `page=store`.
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
        idle:
          params.loops === "on"
            ? "always"
            : params.loops === "off"
              ? "never"
              : "motion",
        bandBlur: params.blur === "1",
        page: params.page === "store" ? 1 : 0,
      }}
    />
  );
}
