# P00 · Inventaire du 23 décembre 2026

[Plan](../README.md) · [Matrice de parité](../PARITE.md) · [Inventaire CSV](inventaire.csv)

Base de lecture `808c3b2c`, avec les changements locaux présents lors de l’audit. Les huit analyses Astra Medium ont été relues et intégrées ci-dessous. Elles établissent le périmètre et les écarts. Elles ne démontrent pas le fonctionnement des bibliothèques Blood. Les références de fichiers sont relatives à la racine du dépôt.

## 01 · macOS

- [Configuration](../../packages/capture/Cargo.toml) et [prise](../../packages/capture/src/screen/mac/capture.rs). Le chemin historique utilise ScreenCaptureKit 8.0.1, SCStream et SCRecordingOutput H.264 MP4 sans son. La configuration active macos_15_0. Le callback attend le départ pour les métriques, ce qui ne suffit pas à prouver que le premier échantillon écrit est synchronisé.
- [Catalogue](../../packages/capture/src/screen/mac/catalog.rs) et [preview](../../packages/capture/src/screen/mac/preview.rs). Conserver filtres, exclusions Dock et icônes, points Retina, région sur écran, aperçu JPEG sans curseur et application multi-écran. Distinguer une source disparue d’un refus de permission.
- [VideoToolbox](../../blood-pkg/os/blood-videotoolbox/decode.blood) ne sonde que le décodage. La capture actuelle n’est pas un encodeur VideoToolbox à transposer tel quel. Pour le lot 02, conserver enregistrement direct et sessions VT comme capacités séparées.
- Écart de support à trancher entre la cible historique macOS 13+, la voie de capture fixe de macOS 14 et le chemin direct macOS 15+. Exiger les résultats par version, par permission et pour l’application installée. Les accès clavier, clics et son sont indépendants.

## 02 · Windows

- [WGC](../../packages/capture/src/screen/win/capture.rs) et [catalogue](../../packages/capture/src/screen/win/catalog.rs). Initialisation WinRT MTA et DPI physique par moniteur. Préserver les identifiants wgc:monitor, wgc:window hexadécimal et ancien HWND décimal, ainsi que l’aperçu DWM sans prise de focus.
- [Surfaces](../../packages/capture/src/screen/win/encoder_surface.rs) et [file](../../packages/capture/src/screen/recording_queue.rs). Distinguer RowPitch et largeur BGRA. Taille paire issue de la première frame, surfaces conservées jusqu’à Processed, 1 à 3 en file et une surface supplémentaire. La limite de 64 Mio porte sur la file. Horloge en ticks de 100 ns.
- [Démarrage](../../packages/capture/src/screen/win/encoder_startup.rs) et [négociation](../../packages/capture/src/screen/encoder_negotiation.rs). MediaStreamSource vers MediaTranscoder. Budget commun de 10 s, second essai logiciel avant soumission seulement pour rejet de codec ou profil. Un refus de stockage, un timeout ou une perte du GPU reste terminal.
- [Arrêt](../../packages/capture/src/screen/encoding_diagnostics.rs). Surveiller stase, fermeture et saturation. Repères historiques de 15 s pour démarrage WGC, 30 s sans progrès de file, 60 s de finalisation et 70 s d’arrêt. Caméra Media Foundation et loopback WASAPI sont à écrire. Exiger redimensionnement, immobilité, perte GPU, fin de fichier et lecture intégrale sur Windows.

## 03 · Linux

- [Détection](../../packages/capture/src/screen/linux/diagnostics.rs) et [portail](../../packages/capture/src/screen/linux/portal.rs). Wayland et XWayland passent par le portail. X11 direct seulement pour une session X11 locale sans portail v2 utilisable ou sans aucune source annoncée. Ne jamais basculer après refus. La sélection est réutilisée en session sans persistance du jeton.
- [PipeWire](../../packages/capture/src/screen/linux/pipewire/) attend une image exploitable, traite stride, DMA-BUF, mémoire partagée et curseur. L’[implémentation X11](../../packages/capture/src/screen/linux/x11/) combine RandR, Composite et XFixes. Préserver les dimensions impaires des PNG. Le son reste PipeWire même sous X11. L’accès aux entrées dépend du helper et de Polkit.
- [FFmpeg](../../packages/capture/src/screen/linux/ffmpeg.rs) sonde des encodeurs réels avant sélection. H.264 matériel, puis AV1 ou VP9 matériel et H.264 logiciel sont distincts. La prise Matroska horodatée vers MP4 VFR diffère du [rendu VA-API expérimental](../../docs/dev/ffmpeg-gpu-export.md). Exiger une preuve H.264 pour P04. Vérifier également l’installation CLI, le helper, le presse-papiers et le nettoyage DEB, RPM et AppImage.

## 04 · Caméra et son

- [Caméra](../../apps/desktop/src/api/camera-recorder.ts) et [micro](../../apps/desktop/src/api/microphone-recorder.ts) s’appuient sur les appareils Chromium, VP8 WebM à 8 Mbit/s et Opus à 128 kbit/s. Une migration doit remapper les identifiants, garder le choix désactivé si l’appareil manque et réutiliser la preview. Distinguer le format demandé du format obtenu.
- [Stockage](../../apps/desktop/electron/media-segment-storage.cjs). Blocs d’une seconde, 8 blocs ou 32 Mio en attente, opérations de 15 s, publication après synchronisation. Voix off par blocs de 250 ms. Le mute micro a une rampe de 15 ms. Caméra facultative indisponible et échec du micro demandé ont des conséquences différentes.
- [Segments du projet](../../apps/desktop/src/components/editor/composition/session-clips.ts). Les pistes en erreur peuvent faire perdre des segments encore lisibles. L’activation tardive et les réouvertures risquent de remettre une origine à zéro. En P05 mesurer les écarts sur repères communs avant et après pause, reconnexion et réactivation. Vérifier la libération de la piste d’entrée physique, pas seulement la sortie du mixeur.

## 05 · Contrats de commande et projets

L’[inventaire CSV](inventaire.csv) fige **580 entrées**. Une même action peut utiliser plusieurs chemins. Les colonnes de destination sont une première affectation, pas une déclaration de parité.

| Registre | Nombre | Méthode |
|---|---:|---|
| Capture | 26 | Variantes de [Command](../../packages/capture/src/protocol/command.rs) avant les blocs de tests, normalisées en kebab-case |
| capture:request | 22 | 14 appels directs et 8 composites du [preload](../../apps/desktop/electron/preload.cjs) |
| Document | 33 | 18 types vidéo et 15 image via createRenderCommands et createStillCommands |
| Outils | 18 | [Catalogue CLI](../../apps/cli/src/tool-catalog.ts) dont trois hors instance |
| Actions | 213 | 65 clavier, 6 modificateurs et 142 réglages dérivés hors onglet settings selon [action-catalog](../../apps/desktop/src/shortcuts/action-catalog.ts) |
| IPC | 268 | 162 invoke, 61 send et 45 on des précharges desktop et export. Développer les deux familles de presets et les événements de préparation |

Le [canal transactionnel](../../packages/engine/src/document/transaction-channel.ts) accepte 0 à 1000 commandes. Le contrat de l’outil documents.transact exige au moins une commande. Les caches FIFO distincts des opérations et de l’historique retiennent 512 réponses chacun. La profondeur d’historique est de 50 états. Conserver le format des événements sur stdout en mode serve historique. Le [serveur local](../../apps/desktop/electron/authoring/agent-server.cjs) utilise POST /rpc authentifié et une limite de 8 Mio. Il ne constitue pas un serveur MCP.

Lors de la migration, conserver les contextes clavier, IME et priorités de fenêtres. Clarifier pointercancel pour trim et réordonnancement. L’ouverture peut réécrire des données. Utiliser des copies pour les projets éditeur sans version ou v2/3 vers v3, compositions v1–13 vers v14 et captures fixes v1. Préserver les champs annexes des [enveloppes CLI](../../apps/cli/src/document-file.ts).

**Reste ouvert** — compléter par entrée les arguments, droits, sorties, erreurs, événements et annulation. Recenser les menus et transitions non couverts par les registres et obtenir les quatre familles de projets autorisés.

## 06 · Rendu et médias

- [Entrées](../../packages/runtime/src/shared/media-input.ts) et [lecture](../../packages/runtime/src/playback/playback.worker.ts). Conserver MP4, QuickTime, WebM, Matroska, MP3, WAVE, Ogg et ADTS, seek annulable, décodage continu, vignettes et formes d’onde. Distinguer décodabilité et simple détection du conteneur.
- [Rendu](../../packages/runtime/src/rendering/render.ts). L’aperçu et le rendu final partagent leur peintre. Conserver budgets GPU, transparence, limites de texture, perte de contexte et frame strictement avant la fin. Comparer les couleurs et les niveaux audio aux coupes. Le [mixage](../../packages/encoder/src/audio/pcm-mixer.ts) hors ligne emploie des blocs de PCM stéréo 48 kHz, son limiteur diffère de la préécoute.
- [Sélection vidéo](../../packages/encoder/src/mediabunny/video-encoder-selection.ts). MP4 AVC et AAC ou WebM VP9/VP8/AV1 et Opus avec négociation matérielle et logicielle. La sortie MOV serait nouvelle. Conserver les écritures positionnées, le nettoyage et la publication sans écrasement du [stockage](../../packages/storage/src/node/binary-output.ts).
- [Surfaces HTML](../../apps/desktop/electron/authoring/html-surfaces.cjs). Les scènes historiques requièrent un environnement DOM, `ready`, `seek`, fontes et images. Décision conservatoire en P01 — refuser explicitement ces sources dans le moteur natif tant qu’un chemin de conversion éditable n’est pas validé. Préserver originaux et révisions. Une simple image aplatie ne clôt pas cet écart.

## 07 · Références Shotbase

Mesures relatives observées sur les originaux de la [galerie locale](../shotbase/README.md). Elles guident la composition du playground. Ne pas déduire la taille de fenêtre d’une vue recadrée.

| État | Observations | Critère |
|---|---|---|
| [HUD](../shotbase/web/069.webp) | Rapport proche de 8,9:1 et séparateurs à 28,5 %, 63,2 % et 87,4 % | Ancrage préservé entre les trois modes, sélection et refus réels |
| [Static](../shotbase/web/019.webp) | En-tête 9 % de haut, rail 3,1 % et inspecteur 20 % de large. Barre centrée sous le canevas à 39,7 % de largeur | Palette ancrée à l’outil ou à l’objet selon son rôle |
| [Motion](../shotbase/web/016.webp) | Aperçu 54,1 % × 57,5 % du cadre. Timeline presque pleine largeur de 73 à 99,4 % de hauteur | Sélection commune, cadrage préservé et temps partagé |
| [Timeline](../shotbase/web/107.webp) | Transport, règle et pistes occupent environ 21, 15 et 64 % du panneau dans la vue complète | Même instant au clic et après zoom. Une mutation par geste |
| [Bibliothèque](../shotbase/web/097.webp) | Sélection multiple, compteur, actions flottantes. Recherche modale dans la vue 071 | Ne modifier que la sélection. Dissocier copie locale et partage |
| [Réglages](../shotbase/web/101.webp) | Navigation latérale sur environ un sixième de la largeur | Conflits, restauration, persistance et retour de permission |

## 08 · Outillage Blood

Lors de cet audit historique, le verrou retenait huit dépendances, dont motion et ui au commit aca318dd3399d2e5fd63f1c4ac201eb34419c615. Garder SDK et std-store ensemble. Blood 0.0.20 cible Linux glibc x86-64-v3 ou arm64 avec dotprod, macOS Apple Silicon et Windows expérimental. Prévoir Clang 19+ pour UI Linux, CLT 16.3+ sur Mac, Clang, lld-link, MSVC et SDK Windows côté Windows. Reconfirmer sur chaque machine avant distribution.

- Le module Linux de Blood UI peut compiler sans backend exploitable en l’absence des en-têtes de développement. Vérifier WebGPU v29, texte, Wayland et XCB à l’édition de liens. Les métadonnées ELF de ui_linux.h utilisent de l’assembleur GNU que la version épinglée désactive par défaut.
- L’implémentation Linux de shell_linux.c ne fournit pas toutes les capacités des hôtes Mac et Windows. Ne pas déduire de la présence des signatures la disponibilité des raccourcis globaux, textures externes, verre de fenêtre, IME ou accessibilité.
- Examiner avant publication les notices Unicode et Wayland, les binaires de wgpu-native et leurs dépendances, les conditions FFmpeg, [les licences](../../LICENSING.md) et [les attributions](../../THIRD_PARTY_NOTICES.md). Les packages génériques doivent rester séparables du code tiers sous licence spécifique.

## Volumétrie hors tests

Mesure du 23 décembre 2026 dans le workspace local. Les lignes physiques comprennent les commentaires et les lignes vides. Les fichiers proviennent de Git, y compris les ajouts locaux non ignorés. Exclusion des noms et dossiers de tests, specs, fixtures et mocks, puis retrait des éléments Rust portant `#[cfg(test)]` ou `#[test]` par analyse syntaxique avec tree-sitter-rust. Les manifestes Blood sont exclus.

| Répertoire | Langages retenus | Fichiers | Lignes physiques | Non vides |
|---|---|---:|---:|---:|
| packages/capture | Rust | 194 | 25 253 | 23 776 |
| packages/system-metrics | Rust | 5 | 589 | 576 |
| packages/engine | TS et JS | 327 | 22 984 | 21 674 |
| apps/desktop/src | TS, Vue et CSS | 1 082 | 110 304 | 105 617 |
| blood-pkg | Blood | 26 | 630 | 576 |
| engine/blood | Blood | 6 | 538 | 498 |
| apps/blood-cli | Blood | 4 | 245 | 228 |
| apps/blood-playground | Blood | 6 | 417 | 393 |

Les sous-ensembles historiques ne couvrent pas Electron, toutes les bibliothèques, les traductions ni les ressources. Les 1 830 lignes Blood décrivent un prototype de 42 fichiers. Le rapport des tailles ne mesure pas la parité.
