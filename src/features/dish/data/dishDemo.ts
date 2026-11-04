import type { GooDrop } from "@/ui/matter/GooCanvas";

/**
 * Plat de démonstration de la Phase 0 (poulet miel-soja de handoff/data/seed.json) : il sert à mesurer le coût
 * du goo en continu. Positions relevées sur la capture 01 (cadre 390). Couleurs = données du plat et des produits.
 */
const CHICKEN_DISH = {
  colors: ["#FFF4D2", "#FFC24F", "#F27D1C", "#B9470B"],
  positions: [0, 0.34, 0.7, 0.95],
} as const;

/** Encre lisible sur la couleur du plat (champ `colors.ink` des recettes du seed). */
export const DISH_INK = "#2A1205";

export const DISH_DROPS: readonly GooDrop[] = [
  { x: 195, y: 300, r: 112, ...CHICKEN_DISH, bob: 3, phase: 0 },
  {
    x: 128,
    y: 418,
    r: 21,
    colors: ["#FFFFFF", "#FF9A4D", "#E8662A"],
    positions: [0, 0.5, 1],
    bob: 4,
    phase: 1.1,
  },
  {
    x: 218,
    y: 432,
    r: 17,
    colors: ["#FFFFFF", "#F4F1EA", "#D9D2C2"],
    positions: [0, 0.6, 1],
    bob: 4,
    phase: 2.3,
  },
  {
    x: 62,
    y: 178,
    r: 34,
    colors: ["#FFF8E0", "#F2E39A", "#C9B95A"],
    positions: [0, 0.5, 1],
    bob: 5,
    phase: 0.7,
  },
  {
    x: 330,
    y: 170,
    r: 32,
    colors: ["#FFF0D8", "#F2B85A", "#C77A2A"],
    positions: [0, 0.5, 1],
    bob: 5,
    phase: 1.9,
  },
  {
    x: 80,
    y: 700,
    r: 40,
    colors: ["#FFF6C8", "#FFD43D", "#E0A100"],
    positions: [0, 0.5, 1],
    bob: 6,
    phase: 0.4,
  },
  {
    x: 195,
    y: 680,
    r: 40,
    colors: ["#F0FFE0", "#9EE07A", "#4FA83A"],
    positions: [0, 0.5, 1],
    bob: 6,
    phase: 2.8,
  },
  {
    x: 310,
    y: 705,
    r: 40,
    colors: ["#FFE6D0", "#FF9A4D", "#D9541A"],
    positions: [0, 0.5, 1],
    bob: 6,
    phase: 1.5,
  },
];
