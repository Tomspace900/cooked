import { useEffect, useState } from "react";
import { useAgentServer, useClaimIdea } from "@/data/agent";
import { type Item, newClientId } from "@/data/items";
import type { Product } from "@/data/products";
import type { Recipe } from "@/data/recipes";
import { FRESHNESS } from "@/design/tokens";
import type { Locale } from "@/i18n/translate";
import { ideaRequest, ideaWait, itemsNeedingIdea } from "./logic/ideas";

/**
 * Exception d'architecture : une seule idée en route à la fois, au niveau du module, même si le plat se remonte.
 */
let asking = false;

/**
 * Les idées de l'agent, en fond (D-142) : quand un produit est à finir et qu'aucune recette ne peut le finir,
 * l'agent écrit une recette pour le finir, avec ce qu'il y a chez toi et au plus 1 ou 2 petits ingrédients. Une
 * seule fois par item (`claimIdea`) ; la recette rejoint la base et le classement la propose. Rien ne s'affiche
 * pendant l'écriture. Une idée par quart d'heure au plus (`FRESHNESS.ideaGapMs`) : les suivantes attendent.
 */
export function useIdeas(
  items: readonly Item[] | undefined,
  recipes: readonly Recipe[] | undefined,
  catalog: readonly Product[],
  staples: ReadonlySet<string>,
  locale: Locale,
): void {
  const server = useAgentServer();
  const claim = useClaimIdea();
  // Relance l'effet quand le délai entre deux idées est passé.
  const [wakeAt, setWakeAt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `wakeAt` n'est pas lu, il relance l'effet après le délai.
  useEffect(() => {
    if (asking || !items || !recipes) return;
    const now = Date.now();
    const wait = ideaWait(items, now, FRESHNESS.ideaGapMs);
    if (wait > 0) {
      const timer = setTimeout(() => setWakeAt(now + wait), wait);
      return () => clearTimeout(timer);
    }
    const item = itemsNeedingIdea(
      items,
      recipes,
      catalog,
      now,
      staples,
      FRESHNESS.urgentDays,
    )[0];
    const product = catalog.find((p) => p.key === item?.catalogKey);
    if (!item || !product) return;
    asking = true;
    const atHome = [
      ...new Set(
        items
          .filter((i) => i.state === "have" && i.removedAt === undefined)
          .flatMap((i) => (i.catalogKey ? [i.catalogKey] : [])),
      ),
    ];
    void (async () => {
      try {
        if (!(await claim(item.clientId))) return;
        await server.recipe({
          kind: "write",
          request: ideaRequest(product, atHome),
          key: null,
          locale,
          requestId: newClientId(),
          listMissing: false,
          variantOf: null,
          idea: { product: product.key, leftover: !!product.leftover },
        });
      } finally {
        asking = false;
      }
    })();
  }, [items, recipes, catalog, staples, locale, server, claim, wakeAt]);
}
