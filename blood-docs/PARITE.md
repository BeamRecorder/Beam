# Registre de parité

[Plan](README.md) · [Fiches techniques](PAQUETS.md) · [Contrat de livraison](ARCHITECTURE.md#livraison)

## P00 · Inventaire fonctionnel
[Rapports P00](audits/README.md) · [Inventaire par nom et famille](audits/inventaire.csv)

Les liens existants servent à comprendre les contrats, les cas limites et les formats de données. Le seul référentiel visuel est [Shotbase](INTERFACE.md). Ce tableau est un point de départ. Le compléter par opération, avec une commande, une destination et une preuve avant de déclarer la parité.

| Existant | Destination Blood | À préserver |
|---|---|---|
| [Capture Rust](../packages/capture/src/) | recording, screen, screenshot, adaptateurs OS | sources, sessions, sélection, horloges, droits, récupération |
| [Client natif](../packages/native-client/) | protocol, hôtes | JSONL, découverte du binaire, durée de vie et erreurs |
| [Documents](../packages/engine/src/document/) | engine/blood/documents | transactions, validation, historique et révisions |
| [Composition](../packages/engine/src/composition/) et [zoom](../packages/engine/src/zoom/) | composition, timeline, camera | règles d’édition, scènes, clips et trajectoires |
| [Images](../packages/engine/src/screenshot/) | annotations, effects, editing | calques, flèches, réglages et sérialisation |
| [HTML](../packages/engine/src/html/) | décision de migration en P01 | inventorier les auteurs de contenu et les anciennes scènes avant retrait du navigateur |
| [Runtime](../packages/runtime/src/) | video, audio, renderer | lecture, worker, seek, peinture, caches et ressources |
| [Encoder](../packages/encoder/) et [hôte export](../packages/electron-export/) | encoder, muxer, export | rendu hors ligne, GPU, mémoire, arrêt et progression |
| [Stockage](../packages/storage/) et [projets](../apps/desktop/electron/projects/) | storage, projects | chemins, atomicité, versions, index et migrations |
| [Mesures](../packages/system-metrics/) | system-metrics | durée, GPU, traçage, bornes de rétention |
| [Hôte desktop](../apps/desktop/electron/) | apps/blood-beam, window, services | fenêtres, démarrage, tray, mises à jour, accès et configuration |
| [API desktop](../apps/desktop/src/api/) | webcam, microphone, services | contrats caméra et micro actuellement dépendants du navigateur |
| [Client desktop](../apps/desktop/src/) | apps/blood-beam | comportements, préférences, raccourcis, traductions et accessibilité |
| [CLI](../apps/cli/) | apps/blood-cli | inspection, édition, scripts, export et codes de sortie |

- [ ] Répertorier tous les points d’entrée de production, commandes, IPC, menus, raccourcis et réglages. Marquer chaque élément comme porté, à porter, bloqué ou remplacé avec décision explicite.
- [ ] Inclure les modes rapide, enregistrement et studio, le téléprompteur, le sélecteur de couleur, les raccourcis de saisie, les options avancées, la restauration après crash et le nettoyage des médias.
- [ ] Constituer des copies de projets de référence autorisées, dont un ancien schéma, un projet multisegment, une image annotée et une session interrompue. Préserver les originaux.
- [ ] Associer à chaque usage la commande d’origine, les entrées, la sortie observable, les erreurs, le propriétaire cible et les écarts connus. Comparer le résultat fonctionnel avec Beam et la présentation avec Shotbase.
- [ ] Analyser les dépendances liées aux contenus HTML, aux codecs propriétaires et aux bibliothèques tierces. Faire trancher les écarts impossibles à porter tels quels.

## Matrice de livraison

`—` signifie « aucune preuve jointe pour la cible ». Remplacer par un lien vers une observation datée. Différencier **compilé**, **exécuté**, **fonctionnel** et **bloqué**. Pour une API exclusive à un OS, inscrire « sans objet » avec le backend équivalent. Le support d’une plateforme ne se déduit pas de celui d’une autre.

| Résultat | macOS | Windows | Linux Wayland | Linux X11 |
|---|---|---|---|---|
| Compilation propre et démarrage | — | — | — | — |
| CLI sans fenêtre et serveur MCP | — | — | — | — |
| Permissions, refus et révocation | — | — | — | — |
| Écran, fenêtre et zone en PNG | — | — | — | — |
| Enregistrement MP4 après pause et reprise | — | — | — | — |
| Webcam, micro, sortie audio, synchronisation | — | — | — | — |
| Curseur séparé, raccourcis et saisie | — | — | — | — |
| HUD, multi-écran, DPI, accessibilité | — | — | — | — |
| Static et réouverture des calques | — | — | — | — |
| Motion, timeline et montage long | — | — | — | — |
| Transcription, légendes et audio | — | — | — | — |
| Export matériel et logiciel | — | — | — | — |
| Reprise après panne, fichiers et mises à jour | — | — | — | — |
| Installation et désinstallation | — | — | — | — |

## Modèle de preuve

```md
### Date · opération · OS
- Révision, version Blood, architecture CPU, GPU et backend utilisés
- Commande JSON ou scénario manuel et données d’entrée non sensibles
- Résultat attendu, résultat observé et lien vers la preuve
- Temps, mémoire, images perdues ou dérive audio quand pertinent
- Écart, cause connue, responsable et prochaine action
```

## P16 · Distribution

- [ ] Compiler depuis un checkout propre et documenter les SDK et binaires à installer sur chaque plateforme. Séparer les artefacts debug et release.
- [ ] Préparer bundle macOS signé et notarié, installateur Windows signé et paquets Linux documentés. Vérifier le lancement du CLI et les demandes de permission après installation.
- [ ] Recenser les notices et les bibliothèques redistribuées. Vérifier la distribution indépendante de chaque paquet et l’absence d’assets Shotbase dans les livrables.
- [ ] Migrer une copie de bibliothèque existante et démontrer la récupération en cas d’échec. Prévoir une stratégie de retour à la dernière version stable.
- [ ] Comparer les contraintes de performance à l’existant dans les mêmes conditions. Consigner matériel, versions et mesures avant d’adopter un seuil.
- [ ] Résoudre toutes les lignes ouvertes, inventorier les dépendances restantes, mettre à jour le changelog produit puis retirer Rust, Electron et le frontend historique dans des changements séparés et révisés.
