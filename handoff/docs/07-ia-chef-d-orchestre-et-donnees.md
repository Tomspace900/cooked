# 07 — IA, chef d'orchestre et sources de données

## 1. Le chef d'orchestre (sans IA, déterministe)

C'est le cœur de la vue cuisine. Chaque étape a un **départ prévu** (`plannedStartSec`), un **travail actif** (`workSec`), un **minuteur** éventuel (`timerSec`) et un **poste** (`lane`). Quand la réalité dérive (minuteur lancé en retard, minute ajoutée, étape commencée plus tard), le retard se **reporte** sur toute la suite, et l'heure « prêt vers » se recalcule.

Algorithme de référence (extrait des maquettes, à porter tel quel dans `features/plat/conductor/schedule.ts` et à couvrir de tests) :

```ts
/** Recale le plan sur ce qui a vraiment démarré. Temps en ms epoch. */
export function schedule(steps: Step[], t0: number, timers: Record<number, Timer>, entered: Record<number, number>, cur: number, now: number) {
  let carry = 0;
  const starts: number[] = [], ends: number[] = [];
  steps.forEach((st, i) => {
    const planned = t0 + st.plannedStartSec * 1000;
    const real = st.timerSec ? timers[i]?.start ?? null : entered[i] ?? null;
    let a: number;
    if (real != null) { a = real; carry = a - planned; }                       // ce qui a démarré fait foi
    else if (i === cur) { a = Math.max(planned + carry, now); carry = a - planned; } // l'étape en cours ne peut pas être dans le passé
    else a = planned + carry;                                                   // le futur hérite du retard
    let e = a + Math.max(st.workSec, st.timerSec) * 1000;
    if (st.timerSec && timers[i]) e = Math.max(e, timers[i].end);               // +1 min allonge la fin
    starts.push(a); ends.push(e);
  });
  const ready = Math.max(...ends);
  const plannedReady = t0 + steps.reduce((m, s) => Math.max(m, s.plannedStartSec + Math.max(s.workSec, s.timerSec)), 0) * 1000;
  return { starts, ends, ready, delay: ready - plannedReady };
}
```

Cas de test minimaux :
1. Rien ne démarre : `ready` vaut l'heure prévue.
2. Le minuteur 1 est lancé 2 min en retard : toutes les étapes suivantes glissent de 2 min.
3. +1 min sur le minuteur en cours : `ready` +1 min si ce minuteur est sur le chemin critique, sinon inchangé.
4. L'étape en cours est ouverte en avance : son départ réel devient `now`, ce qui peut rattraper du retard.

**Notifications** : au lancement d'un minuteur, programmer une notification locale (expo-notifications) à `end`. Au +1 min, annuler et reprogrammer ; à l'arrêt, annuler. Cela fonctionne écran verrouillé et hors ligne. La séance (`cookSessions`) est aussi enregistrée dans Convex pour être reprise si l'app est tuée.

## 2. Rôles de l'IA

Tous les appels passent par des **actions Convex**, avec des **sorties structurées** (JSON Schema / tool use) validées par zod. En cas d'échec de validation : un seul nouvel essai, puis une réponse honnête dans le bandeau (« Je n'ai pas saisi… »).

| Rôle | Entrée | Sortie | Exigence |
|---|---|---|---|
| **Intention du souffle** | texte (ou transcription), écran courant, état minimal (plat, étape, frigo) | `{ intent, args }`, parmi : `ajouter_course`, `fini`, `aime_pas`, `ok_si`, `idees_avec`, `courses_pour`, `mange_dehors`, `etape_suivante`, `minuteur_lancer`, `minuteur_plus1`, `minuteur_arreter`, `sortir`… | Rapide (< 1,5 s). Un **pré-filtre local par expressions régulières** (comme dans les maquettes) traite les commandes de cuisine sans réseau. |
| **Proposer le moment** | goûts, interdits, nuances, matériel, items `have` (urgents en tête), recettes récentes, moment, humeur éventuelle | 1 à 3 recettes, plus un chuchotement | Utiliser d'abord ce qui est à finir. Ne jamais violer un interdit ni une nuance (tomates **cuites** seulement). Varier par rapport aux 7 derniers jours. |
| **Écrire une recette** | titre, contraintes, matériel | `recipes.steps[]` complet : postes, minuteurs, visuels, chaleurs, ingrédients avec quantités | Les étapes doivent paralléliser : « Pendant ce temps : … ». `plannedStartSec` cohérent. Le visuel est pris dans la liste fermée. Étapes de 12 mots au plus, à l'impératif, au tutoiement. |
| **Variante** | une recette | une recette proche (même base, autre profil de goût) | Garder les ingrédients à sauver. |
| **Lire un ticket** (optionnel) | photo d'un ticket de caisse | items `{ label, short, aisle, quantity, color?, expiresAt estimé }` | Ignorer le non-alimentaire pour le frigo. Rester honnête : `source: 'photo'`, `why: 'lu sur ta photo du ticket {enseigne} du {date}'`. |
| **Apprendre** | retour après repas, phrase « ok pour X si Y » | mise à jour de `tastes` (nuance, poids) et de la recette (« double laque ») | Toujours lisible : le copilote **dit** ce qu'il retient (bandeau « je retiens »). |

**Fournisseur : Claude et Gemini sont branchés tous les deux et comparés en Phase 4** (docs/08). L'interface `llm.ts` expose `structured<T>(prompt, schema, { tier: 'fast' | 'smart' })` : `fast` pour les intentions et les tickets, `smart` pour les propositions et les recettes. Le fournisseur se choisit par variable d'environnement Convex.

## 3. Comment le frigo se remplit

**La piste Gmail est abandonnée.** Dans la boîte de Thomas, aucun ticket de supermarché n'est arrivé par e-mail depuis un an. Le frigo se remplit par trois sources, dans l'ordre d'importance :
1. **Les courses cochées au magasin.** En revenant à la page frigo, les bulles du panier se rangent toutes seules : `source: 'courses'`, `why: 'coché au magasin le {date}'`.
2. **Le souffle.** « J'ai acheté du jambon », « j'ai fini la crème » : intention `achete` ou `fini`.
3. *(Optionnel, Phase 5)* **La photo du ticket papier.** Lue par l'IA (vision), avec la même sortie que « Lire un ticket » : `source: 'photo'`, `why: 'lu sur ta photo du ticket {enseigne} du {date}'`.

Les dates de péremption sont **estimées** à partir de durées par défaut (par produit dans le catalogue, sinon par rayon). Le copilote le dit (« estimé »). L'orange n'apparaît que sur cette base.

## 4. La voix

- **MVP : le texte d'abord.** Le souffle s'ouvre au toucher, avec suggestions et Entrée.
- **Ensuite** : maintenir le souffle lance **expo-speech-recognition** (reconnaissance Android sur l'appareil, locale `fr-FR`, résultats partiels affichés en italique pendant qu'on parle). Le texte final suit le même circuit que le clavier.
- Si la reconnaissance est indisponible : enregistrer l'audio et le faire transcrire côté serveur. Gemini accepte l'audio directement ; avec Claude, il faudrait un service de transcription à part.
- Le pré-filtre local des commandes de cuisine s'applique aussi à la transcription.

## 5. Ce que l'IA ne fait pas

- Elle ne décide pas seule de ce qui est périmé : elle propose, et l'orange s'appuie sur des dates.
- Elle ne cache pas ses sources.
- Elle n'écrit jamais dans `tastes` sans que le bandeau l'annonce et que ce soit annulable.
