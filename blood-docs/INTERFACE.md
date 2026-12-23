# Interface native · Référence unique Shotbase

[Plan](README.md) · [Galerie hors ligne](shotbase/index.html) · [Planches Markdown](shotbase/README.md) · [Provenance](shotbase/sources.csv)

## Méthode clean room

**Shotbase est l’unique base visuelle.** Le portage reprend les comportements, projets, fonctions et erreurs de Beam. Il ne reprend ni son interface Vue, ni ses tokens de couleur, ni ses proportions, ni ses parcours visuels. L’orange et le dégradé du playground ne sont pas des décisions de design. Artcraft inspire uniquement le contrôle par commandes.

- [ ] Pour chaque écran, consigner les vues Shotbase, leur provenance, l’état affiché et les éléments qui relèvent uniquement du montage promotionnel.
- [ ] Décrire la hiérarchie, les distances relatives et les changements d’état avant de dessiner le composant natif. Séparer observations et décisions d’adaptation.
- [ ] Partir d’un fichier vierge. Utiliser uniquement des ressources propres ou autorisées pour le produit. Aucun code, pictogramme extrait, logo Shotbase, photo de démonstration ou capture de référence dans le rendu.
- [ ] Définir les couleurs du thème, le rayon, les bordures, le contraste, les ombres et la typographie à partir des vues complètes. Réserver Liquid Glass aux surfaces de référence qui justifient un effet translucide.
- [ ] Si une fonction Beam n’a pas d’équivalent visible, consigner le manque et proposer une variation à partir du composant Shotbase le plus proche. Faire valider cet écart. Ne pas revenir au design Beam.
- [ ] Conserver le même langage visuel sur les trois OS. Documenter les adaptations de barre de titre, permissions, menus système, lecteurs d’écran, raccourcis et DPI.

## Capture

[![Barre de capture Shotbase](shotbase/demo/3.65.webp)](shotbase/capture.md)

- [ ] Composer une barre flottante compacte, modes regroupés à gauche, sources au centre, options et fermeture à droite. Observer [entrée des trois modes](shotbase/demo/2.20.webp), [barre complète](shotbase/web/069.webp) et [zone](shotbase/web/114.webp).
- [ ] Enregistrer les variantes Image, Vidéo et Web. Modifier les contrôles selon le mode et garder le point d’ancrage de la barre stable. Voir [saisie et largeurs](shotbase/web.md).
- [ ] Construire les choix [micro et caméra](shotbase/web/080.webp), [sortie audio](shotbase/web/039.webp) et [prise en cours](shotbase/web/000.webp). Les permissions et périphériques indisponibles ont un état explicite.
- [ ] Passer de la préparation au décompte, à la vignette caméra avec commandes verticales puis au résultat. Comparer [32,15 s](shotbase/demo/32.15.webp), [36 s](shotbase/demo/36.00.webp) et [actions rapides](shotbase/web/112.webp).
- [ ] Gérer annulation, sélection traversant deux écrans, retardateur, défilement, copie de texte et retour à la bibliothèque sans gêner la cible.

## Static

[![Éditeur Static complet](shotbase/web/019.webp)](shotbase/static.md)

**Structure observée** — projet à gauche en haut, sélecteur Static/Motion centré, actions de sortie à droite, canevas principal, rail d’outils et inspecteur sur le côté droit. La barre d’annotations flotte sous le canevas.

- [ ] Reproduire ces zones et leur priorité à différentes tailles de fenêtre. La place pour l’image reste centrale lorsque l’inspecteur change.
- [ ] Détailler sélection, formes, flèches, dessin, texte, numéro, surlignage et flou. Une palette contextuelle s’ancre à l’outil sélectionné. Voir [palette](shotbase/demo/12.10.webp) et [annotation active](shotbase/web/070.webp).
- [ ] Porter poignées de transformation, déplacement au clavier, ordre des [calques](shotbase/web/076.webp), annulation et restauration.
- [ ] Prévoir le [crop](shotbase/web/092.webp), [masquage](shotbase/web/079.webp), marge, fond, dégradé, image, bruit, ombre, bord, rayon et perspective. Conserver les paramètres de chaque objet.
- [ ] Fermer et rouvrir le projet avec ses calques intacts, puis copier ou exporter le résultat. Utiliser le [guide d’annotation](https://shotbase.com/guide/annotate-a-screenshot) pour les états manquants.

## Motion

[![Éditeur Motion complet](shotbase/web/016.webp)](shotbase/motion.md)

- [ ] Partager l’en-tête et la structure de l’inspecteur avec Static. Lors du changement de mode, la barre d’annotations laisse place à la timeline. Préserver le cadrage sans écraser la source.
- [ ] Distinguer bascule de vue, conversion image vers scène animée et import vidéo. Définir le retour vers Static quand un montage contient plusieurs instants.
- [ ] Lier sélection du canevas, piste et propriété éditée. Prévoir caméra, zoom, curseur, texte animé, masquage, position et perspective.
- [ ] Relever les états [caméra](shotbase/web/081.webp), [mixage](shotbase/web/106.webp), [légendes](shotbase/web/082.webp) et [transcription](shotbase/web/119.webp). Garder la lecture et le temps visibles pendant les réglages.
- [ ] Lire un projet réel avec media, zoom, son, webcam et légendes. Les actions affichées doivent produire leur commande complète et être accessibles au clavier.

## Timeline

[![Timeline détaillée](shotbase/web/107.webp)](https://shotbase.com/guide/motion-timeline)

Les [captures complètes](shotbase/web/016.webp) montrent la règle, les contrôles de lecture et les extrémités des clips. La [démo à 29 s](shotbase/demo/29.00.webp) montre une variante compacte avec trois pistes. Privilégier la capture complète pour la géométrie de l’éditeur, la vidéo pour les gestes et transitions. Le bleu du média, l’orange des zooms et le violet des superpositions sont observés. Les couleurs des autres pistes restent à documenter.

- [ ] Installer le transport au centre, l’édition à gauche, l’échelle de temps et l’historique à droite. Conserver l’alignement de la règle et du playhead à travers toutes les pistes.
- [ ] Dessiner blocs arrondis, limites, poignées, repères, durée, vitesse, forme d’onde et libellés selon l’espace disponible. Ne pas identifier une piste par sa seule couleur.
- [ ] Lier glissement de la tête, clic sur la règle, recherche, défilement et zoom au même temps source. Conserver l’instant sous le pointeur pendant le zoom.
- [ ] Gérer sélection multiple, marqueurs, magnétisme, coupe, trim, déplacement, duplication, collage, raccords, ripple delete et édition des images clés.
- [ ] Un geste continu produit une seule opération dans l’historique. Échap restaure l’état initial. Une piste verrouillée refuse les mutations.
- [ ] Virtualiser les pistes et médias hors champ. Vérifier la lisibilité à petite largeur et pendant une lecture longue avec l’inspecteur ouvert.

## Bibliothèque, réglages et sortie

- [ ] Dessiner [grille et recherche](shotbase/bibliotheque.md), détails, dossiers, étiquettes, épingles, tiroir, accès rapide, confirmation de suppression et états vides.
- [ ] Décliner [premier lancement et réglages](shotbase/reglages.md), permissions, périphériques, raccourcis, stockage, mise à jour et récupération. Rendre compte et abonnement uniquement si le périmètre produit les exige.
- [ ] Construire [export et partage](shotbase/sortie.md), nom, format, dimensions, destination, progression, annulation et résultat. Distinguer copie locale et envoi externe.
- [ ] Réunir pour chaque vue une capture de référence, une capture de l’implémentation à même taille, l’OS et les écarts assumés. Écarter les ombres et le texte de la vidéo publicitaire lorsqu’ils ne font pas partie de l’application.
