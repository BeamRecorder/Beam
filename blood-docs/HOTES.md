# Moteur et applications

[Plan](README.md) · [Protocole](PROTOCOLE.md) · [Bibliothèques](PAQUETS.md) · [Interface](INTERFACE.md)

## engine/blood

Les sous-dossiers sont des responsabilités du moteur. Ils peuvent être séparés en paquets quand un consommateur indépendant le justifie.

| Dossier | Responsabilité | Livraison attendue |
|---|---|---|
| protocol | Décodage, validation et compatibilité | Les deux enveloppes historiques sont distinguées |
| commands | Registre, droits, schémas, dispatch | Toute action est découvrable et rejouable |
| documents | États, transactions, snapshots | Révisions cohérentes et retour arrière atomique |
| projects | Stockage, médias, index et migrations | Copie d’un projet historique ouverte et resauvegardée |
| sessions | Identités et cycle de vie | Aucun état global partagé par deux documents |
| recording | Orchestration des pistes | Prise relisible et récupérable après incident |
| editing | Outils et gestes | Même édition en UI, CLI et MCP |
| rendering | Résolution des frames | Preview et rendu hors écran cohérents |
| automation | Journal, batch, événements | Rejeu déterministe des commandes documentaires |
| export | Tâches et publication | Résultat atomique ou erreur exploitable |

- [ ] Isoler un noyau sans UI, dépendance graphique forcée, permission implicite ni installation de bureau.
- [ ] Migrer le [prototype](../engine/blood/) vers les deux contrats puis remplacer la scène synthétique par un vrai document et de vraies ressources.
- [ ] Gérer ouverture, fermeture, annulation et libération des ressources par session. Conserver les données de récupération en cas de panne.
- [x] Fournir un chemin autonome de bout en bout avec capture, réouverture, modification et export sans fenêtre d’édition. Voir le [parcours X11](preview/README.md).

<a id="apps-blood-beam"></a>
## apps/blood-beam

- [ ] Structurer `src/app`, `windows`, `editor`, `projects`, `settings`, `onboarding`, `components`, `theme` et `i18n`.
- [ ] Implémenter les fenêtres HUD, caméra, décompte, sélection de zone, Quick Snip et téléprompteur. Reprendre leur comportement et dessiner les contrôles selon [Beam Vue](INTERFACE.md).
- [ ] Séparer dans `editor/` les modules static, motion, timeline, canvas, inspector et toolbar. Partager le document, la sélection et la gestion du clavier.
- [ ] Relier les commandes aux menus, raccourcis et gestes. Montrer les erreurs et options de récupération sans fermer toute l’application.
- [ ] Porter ouverture de fichiers, presse-papiers, préférences, raccourcis, tray, lancement, mises à jour, langues, accessibilité et diagnostics.
- [ ] Parcourir capture → bibliothèque → Static → Motion → export en natif sur chaque OS, y compris après redémarrage.

<a id="apps-blood-cli"></a>
## apps/blood-cli

- [ ] Migrer `apps/headless` vers un hôte portable proposant entrée JSONL, commandes ponctuelles, aide et codes de sortie.
- [ ] Reprendre les fonctions de [l’ancien CLI](../apps/cli/) et permettre la sélection explicite du projet, de la révision et de la destination.
- [ ] Offrir mode processus indépendant ou connexion locale autorisée à une session. Publier erreurs et progression sans polluer stdout.
- [ ] Réaliser le scénario cible `beam-cli record --screen 0 --fps 60 --output demo.mp4` avec résolution réelle de la source, gestion du signal d’arrêt et fichier final lisible.
- [ ] Ouvrir, éditer et exporter sans serveur d’affichage quand les backends choisis le permettent. Signaler les demandes système nécessaires à la capture.

<a id="apps-blood-mcp"></a>
## apps/blood-mcp

- [ ] Construire les outils et schémas à partir du registre. Exposer résultats de lecture comme ressources, commandes mutantes comme outils.
- [ ] Isoler les capacités par session et par projet. Rendre explicites l’accès disque, la caméra, le micro, les saisies, la suppression et le partage.
- [ ] Répercuter conflits, erreurs de permissions, progression, annulation et déconnexion sans rejouer les effets déjà validés.
- [ ] Monter puis exporter le même document depuis MCP et le CLI, avec les mêmes révisions et sans logique de montage dans l’adaptateur.

<a id="apps-blood-playground"></a>
## apps/blood-playground

- [x] Migrer le playground existant et étiqueter les scènes synthétiques. Réserver les données de démonstration à cet hôte.
- [ ] Organiser un écran par état de la [galerie Beam](preview/README.md), avec média original ou autorisé et commandes JSON traçables.
- [ ] Exposer variations de taille, DPI, contraste, mouvement réduit, langues et erreurs. Ne pas embarquer les images de référence.
- [ ] Documenter les composants prêts et transférer les composants génériques dans les bibliothèques visuelles. Retirer les actions factices des parcours de production.
