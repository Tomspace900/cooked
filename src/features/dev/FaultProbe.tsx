import { MISSING_QUERY, useServerQuery } from "@/data/serverTrouble";
import type { Fault } from "./params";

/**
 * Mode développeur (`fault=query|render`) : provoque une erreur serveur (requête vers une fonction que le
 * déploiement n'a pas) ou une erreur de rendu, pour vérifier sur le Pixel que l'app tient. Ne dessine rien.
 */
export function FaultProbe({ fault }: { fault: Fault }) {
  useServerQuery(MISSING_QUERY, fault === "query" ? {} : "skip");
  if (fault === "render") throw new Error("Fault probe: render.");
  return null;
}
