import { useLocalSearchParams } from "expo-router";
import { FaultProbe } from "@/features/dev/FaultProbe";
import { parseFault, parseHour } from "@/features/dev/params";
import { FridgeScreen } from "@/features/fridge/FridgeScreen";

export { TroubleScreen as ErrorBoundary } from "@/features/trouble/TroubleScreen";

/**
 * Le frigo et le magasin (D-002), aussi écran de mesure de la chauffe. Paramètres de mesure (mode développeur, via `adb shell am start -d`) :
 * `hour=19.75`, `loops=on|off|motion` (par défaut : on, la matière vit toujours ; motion = D-023, levée), `blur=1`, `page=store`,
 * `goo=0` (sans le gluant entre les bulles, actif par défaut), `fault=query|render` (provoque une erreur serveur ou
 * une erreur de rendu, pour vérifier que l'app tient).
 */
export default function FridgeRoute() {
  const params = useLocalSearchParams<{
    hour?: string;
    loops?: string;
    blur?: string;
    goo?: string;
    page?: string;
    fault?: string;
  }>();
  const fault = parseFault(params.fault);
  return (
    <>
      {fault ? <FaultProbe fault={fault} /> : null}
      <FridgeScreen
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
    </>
  );
}
