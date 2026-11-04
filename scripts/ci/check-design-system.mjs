#!/usr/bin/env node
/**
 * Audit du design system (D-016) : `src/design/` est la seule source de couleurs, tailles de police et durées.
 *
 * Refuse, hors de `src/design/` et des dossiers `data/` (couleurs de produits et de plats = données) :
 * - une couleur écrite en dur (#hex, rgb(…), rgba(…)) ;
 * - une taille de police numérique écrite en dur (`fontSize: 12`) ;
 * - une durée d'animation numérique écrite en dur (`withTiming(x, { duration: 300 })`, `.duration(300)`).
 * Refuse aussi tout import de Skia hors de `src/ui/matter/` : la matière ne se dessine qu'à un seul endroit.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = new URL("../..", import.meta.url).pathname;
const SRC = join(ROOT, "src");

const RULES = [
  { name: "couleur en dur", pattern: /#[0-9a-fA-F]{3,8}\b|\brgba?\(\s*\d/g },
  { name: "taille de police en dur", pattern: /fontSize:\s*\d+/g },
  { name: "durée en dur", pattern: /duration:\s*\d+|\.duration\(\s*\d+/g },
];
const SKIA = /from\s+["']@shopify\/react-native-skia["']/;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const isSource = (path) => /\.(ts|tsx)$/.test(path);
const isExempt = (rel) =>
  rel.startsWith(`design${sep}`) ||
  rel.split(sep).includes("data") ||
  rel.split(sep).includes("__tests__");
const stripComments = (code) =>
  code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const problems = walk(SRC)
  .filter(isSource)
  .flatMap((path) => {
    const rel = relative(SRC, path);
    const code = stripComments(readFileSync(path, "utf8"));
    const found = [];
    if (!isExempt(rel)) {
      RULES.forEach((rule) => {
        (code.match(rule.pattern) ?? []).forEach((hit) => {
          found.push(`src/${rel} : ${rule.name} « ${hit.trim()} »`);
        });
      });
    }
    if (SKIA.test(code) && !rel.startsWith(`ui${sep}matter${sep}`)) {
      found.push(`src/${rel} : Skia importé hors de src/ui/matter/`);
    }
    return found;
  });

if (problems.length) {
  console.error(
    `Design system : ${problems.length} écart(s)\n${problems.map((p) => `  - ${p}`).join("\n")}`,
  );
  process.exit(1);
}
console.log("Design system : aucun écart.");
