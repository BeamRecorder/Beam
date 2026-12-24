# Fondations

[Plan](../README.md) · [Index des paquets](../PAQUETS.md) · [Contrat de livraison](../ARCHITECTURE.md#livraison)

Conserver des bibliothèques sans fenêtre ni accès implicite au disque. Reprendre les valeurs numériques et conventions des projets existants.

[Courbes de zoom](../../packages/engine/src/zoom/zoom-transitions.ts) · [Horloges](../../packages/capture/src/clock/) · [Historique](../../packages/engine/src/history/)

## blood-geometry

**À prévoir** — aucune.

- [x] Définir points, tailles, rectangles, matrices, espaces normalisés et conventions de bord.
- [x] Porter conversion logique ↔ pixels, DPI fractionnaire, intersection, rotation et projection inverse.
- [x] Retrouver la même sélection après aller-retour sur deux moniteurs de densités différentes, origine négative comprise.
- [x] Livrer `blood-pkg/blood-geometry/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison). [Preuve datée](../PARITE.md#blood-geometry).

## blood-time

**À prévoir** — aucune.

- [x] Définir origine monotone, bases de temps rationnelles, nanosecondes de capture et millisecondes de montage.
- [x] Porter LinearTimestampMapper, saturation, erreurs avant origine, refus des retours et mise en correspondance des pistes.
- [x] Consigner les timestamps d’une pause et d’une reprise avec cadence variable et conserver le temps de session écoulé.
- [x] Livrer `blood-pkg/blood-time/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison). [Preuve datée](../PARITE.md#blood-time).

## blood-motion

**À prévoir** — motion officiel.

- [x] Recenser ressorts, interpolation, enveloppes, accélération et amortissement dans le moteur existant.
- [x] Implémenter évaluation à temps arbitraire, continuité et mouvement réduit en utilisant les primitives officielles.
- [x] Produire les mêmes positions aux mêmes instants en lecture, retour arrière et rendu hors ligne.
- [x] Livrer `blood-pkg/blood-motion/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison). [Preuve datée](../PARITE.md#blood-motion).

## blood-camera

**À prévoir** — geometry, motion.

[Point de départ](../../blood-pkg/blood-camera/) — Géométrie du plan et interpolation du zoom. Parité à établir.

- [ ] Distinguer caméra virtuelle, focale, plan, cible, zoom manuel et suivi automatique.
- [ ] Porter interpolation logarithmique, suivi du curseur, raccords, checkpoints, perspective et orbite. Examiner séparément les licences des algorithmes tiers.
- [ ] Rendre une trajectoire avec deux zooms reliés, recoupe et recherche arrière sans saut de cadrage.
- [ ] Livrer `blood-pkg/blood-camera/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-color

**À prévoir** — aucune.

- [ ] Décrire sRGB, linéaire, alpha prémultiplié, profils de source et dégradés.
- [ ] Convertir entre pixels de capture, composition, aperçu et couleurs de sortie avec gestion des profils inconnus.
- [ ] Comparer un aplat, un bord transparent et un dégradé après export et réouverture.
- [ ] Livrer `blood-pkg/blood-color/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-history

**À prévoir** — aucune.

- [x] Définir états immuables, révisions et groupes de modifications sans connaître les types Beam.
- [x] Grouper les gestes, invalider le redo après divergence et appliquer la limite configurée de 50 états côté moteur.
- [x] Une opération composée s’annule en une fois. Une transaction rejetée conserve état, révision et historique.
- [x] Livrer `blood-pkg/blood-history/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison). [Preuve datée](../PARITE.md#blood-history).

## blood-storage

**Critères vérifiés sous Linux** — [preuves et limites](../PARITE.md#blood-storage).

- [x] Séparer lecture, écriture temporaire, validation des chemins et publication atomique.
- [x] Porter remplacement, synchronisation, gestion du disque plein, nettoyage et récupération après interruption.
- [x] Après arrêt en cours d’écriture, rouvrir le dernier document valide et identifier les fichiers récupérables.
- [x] Livrer `blood-pkg/blood-storage/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison). [Preuve datée](../PARITE.md#blood-storage).

## blood-system-metrics

**À prévoir** — adaptateurs système.

- [ ] Définir identité de processus, horodatage, échantillon GPU et distinction entre zéro et indisponibilité.
- [ ] Lire les compteurs DRM, PDH et IOKit puis borner les mesures par tâche.
- [ ] Joindre une synthèse par export et libérer chaque échantillonneur après fin, erreur ou annulation.
- [ ] Livrer `blood-pkg/blood-system-metrics/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).
