import { useLocalSearchParams } from "expo-router";
import { FaultProbe } from "@/features/dev/FaultProbe";
import {
  parseFault,
  parseGoo,
  parseHour,
  parseLiquid,
  parseRim,
} from "@/features/dev/params";
import { FridgeScreen } from "@/features/fridge/FridgeScreen";

export { TroubleScreen as ErrorBoundary } from "@/features/trouble/TroubleScreen";

/**
 * Le frigo et le magasin (D-002), aussi écran de mesure de la chauffe. Paramètres de mesure (mode développeur, via `adb shell am start -d`) :
 * `hour=19.75`, `loops=on|off|motion` (par défaut : on, la matière vit toujours ; motion = D-023, levée), `blur=1`, `page=store`,
 * `goo=0|full|quarter` (sans gluant, ou gluant à pleine ou quart de résolution ; demi par défaut), `rest=60` (60
 * images/s quand le champ est posé), `labels=0` (sans noms, pour mesurer leur coût), `liquid=0..100` (intensité du
 * liquide en %, 50 par défaut), `rim=on|0` (contour toujours, ou jamais ; il s'efface en se remplissant par défaut), `bench=1` (panneau qui bascule ces
 * variantes en direct), `fault=query|render` (provoque une erreur serveur ou une erreur de
 * rendu, pour vérifier que l'app tient).
 */
export default function FridgeRoute() {
  const params = useLocalSearchParams<{
    hour?: string;
    loops?: string;
    blur?: string;
    goo?: string;
    rest?: string;
    labels?: string;
    liquid?: string;
    rim?: string;
    bench?: string;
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
          goo: parseGoo(params.goo),
          restEvery: params.rest === "60" ? 2 : 1,
          bench: params.bench === "1",
          matter: {
            labels: params.labels !== "0",
            liquid: parseLiquid(params.liquid),
            rim: parseRim(params.rim),
          },
          page: params.page === "store" ? 1 : 0,
        }}
      />
    </>
  );
}
