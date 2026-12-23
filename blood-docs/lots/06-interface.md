# Fenêtres et bibliothèque d’interface

[Plan](../README.md) · [Index des paquets](../PAQUETS.md) · [Contrat de livraison](../ARCHITECTURE.md#livraison)

Le client natif part des observations Shotbase. Les primitives officielles Blood UI et Motion sont prioritaires. Les composants Vue, tokens et proportions de Beam ne servent pas à construire cette interface.

[Spécification visuelle](../INTERFACE.md) · [Galerie Shotbase](../shotbase/README.md)

## blood-window

**À prévoir** — hôtes système et Blood UI.

- [ ] Définir fenêtres standard et flottantes, ombres, échelle, coordonnées, zones interactives et relation parent-enfant.
- [ ] Implémenter focus, clic traversant, popovers, raccourcis, masquage de capture, écrans multiples et arrêt propre.
- [ ] Sur chaque bureau, déplacer le HUD, ouvrir un menu, changer de moniteur et confirmer que la capture exclut les surfaces promises.
- [ ] Livrer `blood-pkg/blood-window/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-liquid-glass

**À prévoir** — Blood UI et renderer si nécessaire.

[Point de départ](../../blood-pkg/blood-liquid-glass/) — Styles Blood UI expérimentaux. Parité à établir.

- [ ] Identifier les matériaux réellement visibles dans Shotbase et les limites de chaque compositeur. Relever les licences du shader existant.
- [ ] Porter le matériau seulement où il est justifié, avec bord, diffusion, contraste et variante opaque accessible.
- [ ] Comparer le même contrôle sur fond sombre, clair et détaillé sur les trois OS, y compris transparence réduite.
- [ ] Livrer `blood-pkg/blood-liquid-glass/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-icons

**À prévoir** — géométrie ou primitives vectorielles officielles.

- [ ] Inventorier les fonctions et dimensions de pictogrammes observées dans les planches. Définir des dessins originaux.
- [ ] Produire variantes de taille et de contraste avec noms accessibles et alignement optique.
- [ ] Rendre les icônes de HUD, Static et transport à 1× et 2× sans reprendre logos ni bitmaps des captures.
- [ ] Livrer `blood-pkg/blood-icons/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-ui

**À prévoir** — Blood UI, Motion, icons, liquid-glass.

- [ ] Établir couleurs, typographie, rayons, espacements et comportements à partir des planches Shotbase documentées.
- [ ] Créer segments, boutons, menus, curseurs, champs, panneaux, infobulles, dialogues, clavier et focus visible.
- [ ] Dans le playground, examiner les états normal, actif, indisponible, erreur et chargement, textes longs et mouvement réduit.
- [ ] Livrer `blood-pkg/blood-ui/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).
