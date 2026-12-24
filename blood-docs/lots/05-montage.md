# Composition, rendu et montage

[Plan](../README.md) · [Index des paquets](../PAQUETS.md) · [Contrat de livraison](../ARCHITECTURE.md#livraison)

Les coordonnées, le temps et la sélection doivent rester cohérents pendant les gestes, en aperçu et à l’export. Reprendre la mise en page de Beam Vue avec la barre supérieure unifiée Static et Motion.

[Commandes d’auteur](../../docs/architecture/authoring-protocol.md) · [Static](../INTERFACE.md#static) · [Motion](../INTERFACE.md#motion) · [Timeline](../INTERFACE.md#timeline)

## blood-composition

**À prévoir** — geometry, time, history.

- [ ] Porter scènes, calques, groupes, assets, empilement, transformations, arrière-plans et verrouillages.
- [ ] Conserver identifiants, édition non destructive, héritage, validation et migrations de projet.
- [ ] Charger puis réenregistrer un document image et un montage vidéo sans perdre leurs relations ni leurs attributs.
- [ ] Livrer `blood-pkg/blood-composition/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-timeline

**En cours** — [résultats Linux](../PARITE.md#blood-timeline) — time, composition.

- [x] Conserver les décalages des clips liés lors du déplacement et refuser le franchissement d’un voisin vidéo.
- [x] Verrouiller les clips liés et activer ou couper une piste indépendamment, depuis la timeline ou par [transaction JSON](../../blood-pkg/blood-timeline/README.md).
- [x] Séparer temps source, temps du montage, vitesse, pistes, index et conversion pixel ↔ temps.
- [x] Aimanter déplacements et rognages aux clips, bornes du montage et tête de lecture. Fermer un espace partagé en préservant les décalages audio.
- [x] Exposer le détachement et la commande de volume du clip audio, y compris à l’export.
- [ ] Porter sélection multiple, suppression avec décalage, duplication, réordonnancement, pistes supplémentaires et keyframes.
- [ ] Rejouer les gestes via JSON sur un long projet, annuler chaque geste en une étape et retrouver la frame sous la tête de lecture.
- [x] Livrer `blood-pkg/blood-timeline/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-transitions

**À prévoir** — motion, time.

- [ ] Décrire durée, chevauchement, ordre et espaces d’interpolation.
- [ ] Évaluer fondus, déplacements, masques et raccords de zoom aux bords d’un clip, même très court.
- [ ] Observer début, milieu et fin sur le même montage en lecture et rendu hors ligne sans image résiduelle.
- [ ] Livrer `blood-pkg/blood-transitions/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-text

**À prévoir** — rendu de polices natif.

- [ ] Résoudre les polices et leurs licences, le repli de glyphes, la direction et les sauts de ligne.
- [ ] Calculer forme, dimensions, sélection et caret sans dépendance au DOM. Partager les métriques avec l’export.
- [ ] Conserver alignement et césures sur texte multilingue et signaler les polices manquantes.
- [ ] Livrer `blood-pkg/blood-text/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-annotations

**À prévoir** — geometry, text, composition.

- [ ] Définir flèches, formes, texte, dessin libre, surlignage, numérotation et chemins éditables.
- [ ] Gérer poignées, hit-testing, duplication, ordre, style, verrouillage et regroupement des gestes.
- [ ] Déplacer une annotation après crop et rotation, annuler puis rouvrir sans déplacement du tracé.
- [ ] Livrer `blood-pkg/blood-annotations/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-effects

**À prévoir** — color, geometry.

- [ ] Inventorier flou, pixelisation, ombres, masques, contours, bruit, dégradés, cadres et filigranes.
- [ ] Porter paramètres, zones isolées, cache des ressources et ordre de composition en rendu natif.
- [ ] Vérifier aux bords et en mouvement que la zone masquée reste couverte dans aperçu, presse-papiers et export.
- [ ] Livrer `blood-pkg/blood-effects/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-renderer

**À prévoir** — composition, color, camera, text, effects.

- [ ] Définir surfaces, textures, ownership GPU et budget mémoire. Évaluer les backends Metal, Direct3D et Vulkan disponibles.
- [ ] Unifier rendu image, vidéo, webcam, curseur, annotations et sous-titres, y compris rendu hors écran et perte GPU.
- [ ] Produire la même composition en miniature, preview et export, documenter écarts de couleur et pic mémoire par OS.
- [ ] Livrer `blood-pkg/blood-renderer/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).
