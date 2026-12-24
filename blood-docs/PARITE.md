# Registre de parité

[Plan](README.md) · [Fiches techniques](PAQUETS.md) · [Contrat de livraison](ARCHITECTURE.md#livraison)
[Raccourcis du HUD et suivi des blocages Linux](CAPTURE.md#raccourcis-du-hud)


## P00 · Inventaire fonctionnel
[Rapports P00](audits/README.md) · [Inventaire par nom et famille](audits/inventaire.csv)

Les liens existants servent à comprendre les contrats, les cas limites et les formats de données. Le seul référentiel visuel est [Beam Vue](INTERFACE.md). Ce tableau est un point de départ. Le compléter par opération, avec une commande, une destination et une preuve avant de déclarer la parité.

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
| Enregistrement MP4 après pause et reprise | Objets Blood seuls | CLI lié, sans exécution | — | [Exécution virtuelle partielle](#sessions-multipistes-et-client-electron-24-décembre-2026) |
| Webcam, micro, sortie audio, synchronisation | Objets Blood seuls | CLI lié, sans exécution | — | [Exécution virtuelle partielle](#sessions-multipistes-et-client-electron-24-décembre-2026) |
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

## Exécutions du 24 décembre 2026

Fedora 44 x86-64, Blood dev `8fd5c303d88ca19395f81931e3a5133944e0ae74` construit depuis la distribution 0.0.22, sources Beam de départ `65099af5`. Les preuves ci-dessous portent sur les bibliothèques. Les pilotes matériels et les builds macOS et Windows restent à valider séparément.

### blood-transcript

- `scripts/blood/example.sh transcript` construit et exécute un consommateur dans un workspace temporaire contenant uniquement ce paquet. Le texte corrigé garde son Unicode, ses deux identifiants nuls et sa borne finale de 1 000 ms.
- [Montage découpé](../apps/blood-cli/examples/transcript.jsonl) envoyé au CLI et aux fonctions historiques `buildCaptionTranscript` et `hasCaptionTranscript`. Mêmes résultats JSON. Le mot « word, » traverse la coupe à 1 000 ms, les segments de même plage gardent leur ordre, une correction vide masque le texte reconnu et le clip désactivé reste absent.
- Le résultat de `normalize-transcript` et le fichier produit par le gestionnaire Electron de publication avec destination locale prédéfinie ont les mêmes 1 510 octets. SHA-256 `c12f8a85d1fbe7c66d7d06d272090a6150c60de46d53095dc9de9059a3c60f27`. Ce parcours utilise des légendes fournies, sans inférence audio ni projet ouvert.

### blood-time

- `scripts/blood/example.sh time` compile et exécute le consommateur autonome. À 48 kHz, les positions 48000, 49584, 96000, 240000 et 241920 donnent 0, 33, 1000, 4000 et 4040 ms. La pause de trois secondes reste dans la durée écoulée. Les positions sont fournies au mapper, sans capture matérielle.
- [Commandes JSON](../apps/blood-cli/examples/time.jsonl) via le CLI. La conversion à 1 Hz sature à 18446744073709551615. Un retour de 20 à 19 ticks est rejeté. Le calcul reprend la division entière de [LinearTimestampMapper](../packages/capture/src/clock/mapper.rs).

### blood-history

[Exemple autonome](examples/history/main.blood) via `scripts/blood/example.sh history`. Après 52 opérations groupées et restauration de la version 1, 49 annulations restent possibles avec 50 états maximum. Un doublon préserve le redo. Une branche divergente l’invalide. Le [scénario JSON](../apps/blood-cli/examples/history.jsonl) crée une révision pour un groupe trim et rate, revient à la révision 2 après annulation, refuse une transaction invalide et conserve le redo jusqu’à la révision 3.

### blood-geometry

[Exemple autonome](examples/geometry/main.blood) via `scripts/blood/example.sh geometry`. Aux échelles 1,5 et 1,25, avec une origine à −1280 et une rotation de 90°, les coordonnées reviennent à moins de 10⁻¹² de leur valeur initiale. Un recadrage d’un pixel au bord d’une image 1000 × 1000 devient (998, 998, 2, 2) pour l’encodeur. Les moniteurs sont représentés par des transformations fournies en entrée.

### blood-motion

[Exemple autonome](examples/motion/main.blood) via `scripts/blood/example.sh motion`. Lecture dans les deux sens et changement de cible à 0,25 s. Même position 0,8082879781723022 et même vitesse 2,1083178520202637 avant et après le raccord. Mouvement réduit à la position 1 et vitesse 0. Comparaison numérique au [suivi du curseur](../packages/engine/src/cursor/cursor-motion-evaluator.ts) à 16 ms, pour trois amortissements. Écart inférieur à 10⁻¹⁴.

### Capture et décodage

[Parcours, conditions et limites](CAPTURE.md) · [Capture native sous Linux](preview/native-linux.png). Les validations Linux avec Blood dev `2381615` ont exercé le CLI et l’éditeur sur le même moniteur virtuel. À 750 ms de la prise de trois secondes, une demande de scène a obtenu une réponse en 0,18 ms. Cette observation unique ne mesure ni la latence de la caméra ni les pertes d’images. La cadence du fichier de sortie peut inclure des répétitions. Les trois parcours de capture sur matériel restent ouverts.

### Vérification du verrou eb05554

Le 24 décembre 2026 sur Fedora 44 x86-64, le compilateur et la bibliothèque standard ont été reconstruits à la révision `eb05554ef412b3f28ac1a83e6b825ce3909313fc`. Les onze dépendances du verrou ont été vérifiées hors ligne. Les builds `headless.main`, `beam_desktop.main` et `playground.main` ont abouti. Le lint rapporte un conseil sur les arguments de type chaîne de `blood_muxer.output`.

Le CLI a relu les exemples historique, temps et transcription. Le décodeur natif a extrait un PNG 640 × 360 à 1 500 ms de BeamDemo. Sur XWayland isolé, les captures du moniteur 1280 × 900 et de la fenêtre 640 × 360 ont abouti. Pour la zone de 400 × 240 en (40, 110), curseur masqué, XCB et x11grab ont produit le même SHA-256 des pixels rgb24, `7b2dc55e27105f8ffb0c3eaf6477fa7bb155c392be2abe4258acf082f184cfff`. Les vidéos générées ont 45 et 90 images. La capture 940 × 760 correspond octet pour octet au [PNG de référence](preview/native-linux.png). Échecs observés sans fichier publié pour un portail sans bus et un périphérique V4L2 inexistant. Aucune suite de tests exécutée.

Deux enregistrements supplémentaires d’une seconde ont produit chacun 30 images H.264. La fenêtre Composite a été recadrée à 640 × 360 en (10, 12) et la zone à 400 × 240 en (40, 110). Une fenêtre demandée en 8192 × 900 au-delà des limites a renvoyé `unsupported-mode` sans publier de fichier.

Le lien croisé du CLI Windows expérimental a été effectué depuis Linux avec les 68 fragments LLVM de Blood, Clang 22, les bibliothèques MinGW et le support de pile de compiler-rt. Les alias de secours `alternatename` utilisés par le runtime ont été traduits pour GNU ld. La table des imports du PE x64 contient les fonctions attendues de D3D11, WinRT, Media Foundation et MFReadWrite. Cette vérification de lien ne couvre ni le lancement sous Windows, ni les pilotes, ni le packaging.

Pour macOS 15 arm64, Clang 22 a compilé les 69 fragments LLVM du CLI en objets Mach-O arm64. Les références aux appels caméra, écran et décodage sont présentes. Les SDK Apple et le lien Objective-C ne sont pas disponibles sur cet hôte.

## blood-storage

24 décembre 2026, Linux, [consommateur autonome](examples/storage/main.blood) via `scripts/blood/example.sh storage` → `revision=1->2 synced=true`.
Dans le CLI, SIGKILL pendant le remplacement de edit.json au signal IN_CREATE du temporaire. Après arrêt, 110 592 octets dans le temporaire, 384 octets dans le document précédent et 7 500 426 octets dans le brouillon. Relance puis document-load → old, document-recovery → large. Sur une deuxième session, récupération explicite du montage de 3 500 ms puis relecture à la place du montage de 1 500 ms.
Sur un tmpfs privé de 16 Kio saturé, la sauvegarde a renvoyé `disk-full`. Le SHA-256 du document et la durée relue sont restés identiques. Après SIGKILL pendant une écriture de 7,5 Mo, la réouverture sous verrou a supprimé le temporaire et retrouvé le document précédent et son brouillon distinct. La panne électrique, Windows et macOS restent à vérifier. Les journaux de capture suivent un autre mécanisme.

### Sessions multipistes et client Electron, 24 décembre 2026

[Configuration et limites des commandes](CAPTURE.md#sessions-et-audio). Sur Linux, Mutter avec XWayland isolé et un serveur PipeWire privé à deux périphériques virtuels. Aucun accès à une caméra ou à un microphone physique.

- Le [client Electron](../apps/desktop/electron/capture/capture-engine.cjs) lancé sous Node a construit la configuration avec le module de production, puis envoyé `discover`, `prepare`, `start`, `pause`, `resume`, `stop`. Le lecteur Electron a reconnu `screen/segment-0001.mp4`. Parcours complémentaire dans une fenêtre Electron isolée avec preload en sandbox, gestionnaire `capture:request` du dépôt et service de chemins réel. Préécoute système, préparation par défaut avec PID, démarrage, pause, reprise, arrêt en deux étapes puis annulation de la prise suivante. Electron a renvoyé un identifiant projet et un fichier disponible sous `Beam/user/projects/studio`. Chacun des deux MP4 contient 52 images de 640 × 360 à 60 images/s. Le décodeur natif a extrait une image de chacun à 250 ms. Ce parcours exclut le HUD, le renderer de production et les services de pistes annexes d’Electron. Les actions `cancel` à l’état armé et `discard` en cours de prise ont rendu `idle` avec une racine vide pour un nouveau projet. Après renommage du projet et ajout d’un champ personnalisé, une deuxième prise a conservé le champ et les deux sessions dans le dossier renommé.
- Via JSON Lines à 30 images/s, deux segments H.264 de 640 × 360 à 866,667 ms. Chaque piste WAV contient 40 851 puis 40 831 trames stéréo. Les tailles réelles de 326 852 et 326 692 octets correspondent aux longueurs RIFF et PCM annoncées. Écart de durée entre vidéo et audio inférieur à une image sur cette prise courte. La mesure ne donne ni la latence des périphériques ni la dérive sur une longue prise.
- Avec des identifiants caméra et micro introuvables, `fail-fast` a renvoyé `device-unavailable` à la préparation. La politique de poursuite a produit deux segments écran, deux segments système et quatre avertissements explicites dans le manifeste.
- Sur la route minutée, ffprobe a identifié 54 images en 1,8 s et deux pistes AAC stéréo à 48 kHz de 1,8 s chacune. Sur deux prises WAV simultanées, le signal envoyé à la seule sortie virtuelle a atteint −2,4 dB sur la piste système et le micro virtuel est resté au plancher de mesure.
- La compilation croisée Linux utilise une étape locale de liaison MinGW avec symboles de compatibilité pour le runtime. Un avertissement de liaison sur la section `.drectve` reste à examiner. Aucun exécutable Windows lancé. Les objets Mach-O ARM64 issus de Blood ne couvrent pas les ponts Objective-C et aucun binaire Apple n’a été lié.
- Sous forte charge, une prise avait livré 566,667 ms de vidéo contre 856,792 ms de son. Après correction de la cadence, un blocage volontaire du processus d’encodage de 900 ms pendant le premier segment a donné 733,333 ms de vidéo, 705,146 ms de son système et 705,146 ms de micro. Le segment après reprise a donné 866,667 ms et deux fois 850,667 ms. La répétition d’images conserve la durée au prix de mouvements figés lors du blocage.

### Matériel Linux et panneau de capture, 24 décembre 2026

- Une caméra V4L2 intégrée a fourni 30 images 640 × 480 avec les numéros de séquence 1 à 30. Aucune image de cette vérification n’a été sauvegardée ou affichée.
- Une prise consentie sur GNOME Wayland par portail a produit 301 images 1920 × 1200 et deux WAV de 480 118 trames chacun à 48 kHz. Pic micro à −11,4 dB. Aucune source sonore en lecture, la piste système est intégralement silencieuse. Les médias privés restent hors du dépôt.
- Sur XWayland isolé, le [HUD](CAPTURE.md#hud-flottant) a publié deux segments après pause et reprise. Le rectangle dessiné de (175, 175) à (815, 535) a produit un PNG 640 × 360. La commande directe de capture a aussi produit un PNG 640 × 450 sans FFmpeg dans le PATH.
- Une prise temporaire sur un bureau isolé a produit 104 images H.264 écran en 1280 × 900 et 104 images H.264 caméra en 640 × 480. La fenêtre caméra a présenté 21 images distinctes et les propriétés X11 ABOVE et STICKY. La limite de cinq secondes a interrompu la réponse finale après encodage. Les pistes temporaires ont été supprimées. Après passage en lecture non bloquante, l’aperçu a été vérifié avec une mire et l’arrêt a ramené le HUD à son état initial.
- Le lanceur sur un bureau Wayland isolé a conservé le portail pour la barre XWayland. Avec un média, l’éditeur a créé une surface Wayland native et envoyé ses premières images.

### Montage multipiste

- Avec une vidéo à 1 000 ms et un son lié à 1 120 ms, déplacer la vidéo à 1 600 ms donne un son à 1 720 ms. Déplacer le son vers 10 ms donne 0 et 120 ms. Annuler puis rétablir restaure les deux positions ensemble. Le passage par-dessus un autre fragment vidéo est refusé sans changement de révision.
- Sur la même scène, couper le son laisse la vidéo active. Verrouiller la piste audio protège aussi son partenaire vidéo. Le déverrouillage par identifiant de clip libère la paire.
- Deux exports du même passage de 8,3 s du WebM de démonstration donnent −32,9 dB et −38,9 dB en moyenne à 100 et 50 %. L’inspecteur a aussi permis le passage à [105 % avant verrouillage](preview/locked-tracks.png). L’aperçu de l’éditeur reste muet.
- Sur la mire de 3 s, un glissement de 146 px a déplacé V1 et A1 ensemble. Le bouton de fermeture de l’espace a rétabli les 3 s initiales. Un glissement de 8 px près de zéro est resté aimanté à zéro. Le moteur a aussi préservé les 120 ms de fin audio après la coupe vidéo en fermant uniquement le vide partagé.

### Superposition des fenêtres Linux

- Sur un bureau Mutter 50.6 isolé avec son propre XWayland, une fenêtre normale créée après le HUD puis remontée a obtenu le focus. L’ordre de bas en haut fourni par le gestionnaire est resté fenêtre normale, barre en cours de prise, bulle caméra. Les deux panneaux avaient ABOVE. La barre a perdu STICKY après redimensionnement. Cette vérification utilisait une mire et ne couvre ni les autres compositeurs ni les applications en plein écran exclusif.

## blood-timeline

24 décembre 2026, Linux x86-64, Beam 65099af5 avec modifications locales, Blood 0.0.22. Compilation des applications avec 22a8a91f et analyse du dépôt avec le SDK épinglé à eb05554e. Le [consommateur autonome](examples/timeline/main.blood) exécuté via `bash scripts/blood/example.sh timeline` retrouve le clip 1800 à 1 800 000 ms après conversion aller-retour sur 1 440 pixels. La fin de la piste de 3 600 clips est exclue.

Dans un document JSON d’une heure, découpe à 30 minutes et changement de profondeur dans une transaction. Une annulation restaure exactement le document initial. Sur un média avec audio, [superposition et changement de profondeur](../apps/blood-cli/examples/layers.jsonl) donnent V1 à 2, V2 à son ordre par défaut et A1 inchangée. Le contrôle visuel porte sur [la démo](preview/studio-tracks.png). Restent la sélection multiple, les pistes dynamiques, les images clés et la vérification à l’image près sur un long média.

## Projets antérieurs

Sur copies isolées, 183 documents retrouvés et relus sans altération, dont 152 Studio, 4 Instant et 27 captures. Le moteur a ouvert 178 sources. Cinq projets incomplets ne contenaient pas de vidéo écran exploitable. L’ouverture d’une source ne garantit pas la restitution de chaque montage. La projection des coupes est limitée aux clips écran compatibles d’une même source. Sur une capture de démonstration, le style écrit dans le fichier annexe a été retrouvé à l’identique dans un nouveau processus et le JSON d’origine est resté inchangé.

## blood-recording

Le 24 décembre 2026 sous Linux x86-64, Beam 65099af5 avec modifications locales, Blood 0.0.22 (22a8a91f). Le [consommateur autonome](examples/recording/main.blood) a atteint Completed après pause et reprise. Le calcul à 16:9 donne 3, 2 et 1 images aux largeurs 1 920, 3 840 et 7 680 px. La fonction de surveillance signale un blocage à 30 secondes sans progrès. Elle ne débloque pas encore le flux FFmpeg.

Prise isolée X11 à 30 i/s. Les deux WAV du premier segment durent chacun 1,475250 s pour 1,500000 s de vidéo. Au second segment, 1,462063 s pour 1,466667 s. Écart de durée inférieur à une image sur cette prise courte. Les sources audio étant silencieuses, la synchronisation perceptible reste à mesurer. [Limites](CAPTURE.md).

## Vérifications complémentaires du 24 décembre 2026

Linux x86-64, travail local sur Beam 65099af5, Blood 0.0.22, compilateur de développement 22a8a91f. Les consommateurs sont compilés hors du graphe des applications par `scripts/blood/example.sh`.

### Microphone et audio système

Le consommateur microphone décode une entrée et vérifie le passage de 0,9986111 à 0 en 720 trames. Le consommateur system-audio lit un niveau, libère la préécoute puis enregistre 500 ms sur PipeWire privé. Le niveau et la sauvegarde sont disponibles. La prise de son sur les périphériques physiques et les validations Windows et macOS restent ouvertes.

### blood-webcam

La mire 2 × 2 BGRA convertie puis retournée horizontalement et verticalement donne les intensités rouges 40, 30, 20, 10. À 1 920 × 1 080, le cadre passe de 432 × 432 à 216 × 216 quand le zoom passe de 1 à 2. Le test du flux physique avec pauses et réouverture reste distinct.

### Interruption et perte de piste

Après pause et interruption forcée du CLI, la bibliothèque a trouvé la prise hors index par son manifeste partiel et rouvert un segment de 1 333 ms. Cette récupération ne promeut aucun fichier incomplet. Lors d’une deuxième prise, arrêt du serveur PipeWire isolé pendant la capture. Le statut indique `degraded`, les deux niveaux passent à null et `failedTracks` indique le système et le micro. Après arrêt, vidéo H.264 lisible de 4,533 s et deux avertissements dans le manifeste. La reprise automatique d’un périphérique reconnecté reste ouverte.

### Montage et capture d’écran

Découpe d’un document de 8 s à 2 s, duplication du premier clip et suppression avec décalage. Les débuts successifs passent de [0, 2000] à [0, 2000, 4000], puis reviennent à [0, 2000] avec les points d’entrée source d’origine. Un autre scénario JSON place une flèche, recadre, annule et rétablit le recadrage puis exporte un PNG vérifié de 320 × 180 px.
