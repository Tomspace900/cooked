import { useLocalSearchParams } from "expo-router";
import { BenchScreen } from "@/features/bench/BenchScreen";
import { parseHour } from "@/features/dev/params";

/**
 * Écran-banc de la Phase 0. Paramètres de mesure (mode développeur, via `adb shell am start -d`) :
 * `hour=19.75`, `loops=on|off|motion` (par défaut : on, la matière vit toujours ; motion = D-023, levée), `blur=1`, `page=store`,
 * `goo=0` (sans le gluant entre les bulles, actif par défaut).
 */
export default function BenchRoute() {
  const params = useLocalSearchParams<{
    hour?: string;
    loops?: string;
    blur?: string;
    goo?: string;
    page?: string;
  }>();
  return (
    <BenchScreen
      options={{
        hour: parseHour(params.hour),
        idle:
          params.loops === "motion"
            ? "motion"
            : params.loops === "off"
              ? "never"
              : "always",
        bandBlur: params.blur === "1",
        goo: params.goo !== "0",
        page: params.page === "store" ? 1 : 0,
      }}
    />
  );
}
