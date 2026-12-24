# Interface native · Beam Vue

[Plan](README.md) · [Avancement par paquet](AVANCEMENT.md) · [Captures](preview/README.md)

## Objectif actif

La référence de chaque composant est l’application Beam Vue/Electron du dépôt. Reprendre ses dimensions, ses rayons, sa typographie, ses icônes, ses couleurs, son mouvement et son comportement au clavier et à la souris. Les anciennes études Shotbase et Cap restent archivées. L’éditeur partage une fenêtre et une barre supérieure entre Static et Motion.

## Organisation

Chaque tâche déléguée reçoit un nouvel agent Astra low ou medium. Conformément à AGENTS.md, les agents fournissent des analyses en lecture seule. Sol écrit le code produit, relit les différences, exécute les validations finales et tient le registre des écarts. Aucun nouveau test unitaire demandé. Travailler sur les données de démonstration et des profils isolés.

Pour chaque état, capturer Vue et Blood à la même taille, au même facteur d’échelle, dans la même langue et le même thème. Rejouer l’action par JSON et vérifier son résultat observable, l’erreur éventuelle et la persistance. Séparer dans le suivi les états sans capture, les différences de rendu, les comportements absents et les validations par OS.

## Capture

| État | Vérifié sous Linux X11 | Écarts à traiter |
|---|---|---|
| Préparation 763 × 88 · [Vue](preview/vue/vue-preparation.png) · [Blood](preview/beam-preparation.png) | Attente après sélection, annulation par Échap, départ par Entrée, retour au lanceur | Clic droit et raccourci des menus, lissage des contours et teintes des icônes |
| [Réglages](preview/beam-recording-settings.png) | Persistance du démarrage manuel et de la visibilité, relecture JSON | Synchronisation des changements externes pendant une session |
| [Survol](preview/beam-hover.png) | Alpha maximal mesuré à 0, puis 255, puis 0 après sortie | Vérifier les autres compositeurs et la capture plein écran |
| [Caméra](preview/beam-camera-fixture.png) | Position hors zone sur mire synthétique, pause et reprise | Refaire avec caméra physique et vérifier les configurations sans espace libre |

Mesures de la préparation manuelle du 25 décembre 2026, thème sombre à échelle 1. Dans Electron, les sélecteurs caméra, micro et sortie commencent à 138, 266 et 413 px avec des largeurs arrondies de 124, 143 et 150 px. Le bouton Record occupe 131 × 36 à (607, 26). Le rendu Blood utilise ces dimensions au repos et la [police de Beam](../apps/blood-beam/fonts/README.md) en graisses 400, 600 et 700. Comparaison des deux images de 763 × 88 avec ImageMagick `compare -metric RMSE` sur les PNG complets, erreur normalisée de 0,0744202. Les coins, l’anticrénelage et certains pictogrammes diffèrent encore.

Les contrôles Windows et macOS restent ouverts pour ces quatre états.

- [ ] HUD initial 672 × 268, contenu 640 × 236, marge 16, rayon 16. Vérifier Recorder, Screenshot, Instant, Quick Snip et sources indisponibles.
- [ ] Trois cartes de cible, menus des appareils, téléprompteur, historique et réglages. Vérifier les effets de chaque choix, les annulations et le focus.
- [ ] Sélecteurs de fenêtre, écran et zone, recherche, aperçu, DPI et écrans multiples.
- [ ] Barre active 352 × 88, décompte, pause, reprise, redémarrage, suppression, arrêt, avertissements et finalisation.
- [ ] [Téléprompteur](preview/README.md) en édition et lecture. Contrôler le retour à la ligne, les raccourcis globaux, le redimensionnement, les préférences et la reprise de session. [Limites X11](CAPTURE.md#téléprompteur-sous-linux).
- [ ] Bulle caméra et contrôles, déplacement, miroir, disponibilité et exclusion de capture.

## Static

- [ ] Panneau de propriétés, déplacement, dock flottant, sélection et recadrage.
- [ ] Flèche, texte, formes, dessin libre, images, fond et menu étendu.
- [ ] Calques, groupes, alignement, annulation et rétablissement, copie et export.

## Motion

- [ ] Rail, panneaux Canvas, Clip, Zoom, Cursor, Captions et Audio. Reprendre chaque curseur, saisie, menu, valeur par défaut et état indisponible.
- [ ] Prévisualisation, recherche, préréglages, lecture, zoom et raccourcis.

## Timeline

- [ ] Barre 48 px, en-têtes 160 px, règle 28 px, tête de lecture, magnétisme et niveaux de zoom.
- [ ] Pistes réordonnables, miniatures, formes d’onde, zooms, transitions, sous-titres, multi-sélection, poignées et menus contextuels.

## Bibliothèque, réglages et sortie

- [ ] Fenêtre 720 × 680, navigation, recherche, général, apparence, accessibilité, raccourcis, enregistrement, éditeur vidéo, mises à jour et à propos.
- [ ] Anciennes bibliothèques et projets, migration, historique, export PNG/vidéo, destination, progression, annulation et diagnostic.
