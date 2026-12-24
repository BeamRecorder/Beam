# Architecture cible

[Plan](README.md) · [Paquets](PAQUETS.md) · [Contrats JSON](PROTOCOLE.md)

Le code applicatif et les bibliothèques développées pour Beam seront entièrement en Blood. Le produit final ne chargera ni Electron, ni Chromium, ni WebView, ni code applicatif Rust, Vue, JavaScript ou TypeScript. Les API d’OS, FFmpeg, pilotes, shaders et dépendances natives du SDK Blood doivent être identifiés et conditionnés par plateforme. La promesse « 100 % Blood » concerne le code propriétaire de l’application. Les dépendances tierces ont leurs propres langages et licences.

## Frontière native actuelle

Le CLI fournit les services caméra, écran, lecture vidéo, horloge et processus. Les appels JSON ne peuvent pas fournir un chemin arbitraire au pilote. La lecture des périphériques, la lecture des médias et l’encodage ont des contrats distincts. [État des backends](CAPTURE.md).

La cible intégralement Blood reste ouverte. Les sessions V4L2 appellent directement les primitives Linux depuis Blood. Des adaptateurs C et Objective-C dans `blood-pkg/os/` portent encore les interactions avec les autres SDK. Les sources de chaque système sont sélectionnées au lien par les manifestes. Le moteur de documents n’importe ni SDK graphique ni pilote.

## Migration du workspace

| Départ | Destination | Rôle |
|---|---|---|
| `blood/workspace.blood`, `blood/package.lock` | `workspace.blood`, `package.lock` | Résolution commune, versions reproductibles |
| `blood/blood-*` | `blood-pkg/blood-*` | Paquets génériques et publiables |
| `blood-pkg/os/blood-*` | Adaptateurs par API ou famille | Services natifs, durée de vie et traduction des erreurs |
| `blood/beam-engine` | `engine/blood/` | Domaine et point d’entrée JSON de Beam |
| `blood/apps/headless` | `apps/blood-cli/` | JSONL et commandes shell |
| `blood/apps/playground` | `apps/blood-playground/` | Catalogue isolé et scénarios visuels |
| Nouvelle application | `apps/blood-beam/` | Bureau natif |
| Nouvel adaptateur | `apps/blood-mcp/` | Outils et ressources MCP |
| Documentation | `blood-docs/` | Plan, sources visuelles et preuves |

- [x] Inventorier les membres, versions et dépendances du [workspace expérimental](../workspace.blood). Préserver le fichier de verrouillage et les changements locaux existants.
- [x] Déplacer les membres dans les dossiers préfixés, conserver les noms de manifestes avec underscores et résoudre les chemins depuis la racine.
- [ ] Isoler caches, binaires et SDK du dépôt. Exclure les planches Shotbase du packaging et des exemples publiés.
- [ ] Documenter les commandes de compilation depuis un checkout propre. Résoudre le conflit Clang 22 et Blood UI Linux ainsi que la découverte de wgpu-native sans dépendre d’un cache personnel.
- [x] Actualiser les liens de cette documentation et la provenance des portages après déplacement. Retirer le workspace expérimental redondant uniquement après reprise des sources.
- [ ] Décrire dans les consignes du dépôt le périmètre Blood, la séparation entre conventions Vue historiques et nouveau client, et les responsabilités de capture pendant la transition.

## Dépendances

```text
apps/blood-beam ─┐
apps/blood-cli ──┼── JSON ── engine/blood ── ports de services ── blood-pkg/blood-*
apps/blood-mcp ──┘                    │
                                sessions et documents

apps/blood-playground ── composants UI + client JSON de démonstration
```

Le moteur ne connaît aucune fenêtre. Les hôtes apportent fichiers, périphériques, horloges et capacités natives explicitement. Les composants graphiques n’accèdent pas directement au disque, à la caméra ou aux codecs. Les bibliothèques ne dépendent jamais du moteur ou d’un hôte. Les adaptateurs propres à un OS sont choisis au montage de l’hôte. Un consommateur de géométrie ou de transcription ne doit pas embarquer les SDK graphiques.

Les opérations sur les médias transmettent des identifiants opaques, des bornes temporelles et des métadonnées. Le producteur fixe la durée de vie, le nombre maximal de buffers, l’annulation et la restitution des textures. La capture et l’export utilisent des files bornées. Les commandes JSON ne transportent ni paquets PCM continus ni surfaces GPU.

## Livraison

Chaque dernière case de paquet comprend les éléments suivants.

1. Un `package.blood` versionné, un nom public stable et un graphe minimal vérifié depuis un consommateur extérieur à Beam. Documenter les dépendances officielles avant d’ajouter une abstraction.
2. Une API publique avec entrées, unités, erreurs, capacités, durée de vie et responsabilité de libération des ressources. Types dans des fichiers dédiés et fichiers produit sous 500 lignes.
3. Un README donnant un exemple autonome et exécutable, une matrice de support, les coûts ou limites connus et les modalités de mise à jour.
4. La provenance du comportement, les attributions, les licences des dépendances et la décision sur ce qui peut être redistribué. Aucune publication automatique.
5. Une preuve datée rattachée à la [matrice](PARITE.md) avec version Blood, révision, OS, machine, scénario, résultat observable et écart restant. Un binding qui compile ne valide pas le service correspondant.

## Arbitrages à conserver

- Relire le chemin fonctionnel existant avant chaque portage. Comparer les erreurs et la récupération autant que le résultat nominal.
- Prioriser le comportement ScreenCaptureKit actuel sur macOS. Le module VideoToolbox offre séparément encodage et décodage. Sous Windows, distinguer la capture WGC, les textures D3D11 et la chaîne WinRT existante.
- Documenter les écarts entre X11 et Wayland, notamment sélection interactive, permissions, curseur et raccourcis. Le mode headless n’annule pas une obligation de consentement.
- Recenser les fonctions HTML et JS de composition existantes. Décider d’un format natif, d’une migration ou d’une limitation documentée avant de déclarer la parité. Il en va de même pour les captures web dynamiques.
