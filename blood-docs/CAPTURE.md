# Capture et lecture vidéo natives

[Compilation](BUILD.md) · [Matrice de parité](PARITE.md) · [Protocole](PROTOCOLE.md)

## Commandes locales du lanceur

Le 25 décembre 2026, sur Linux x86_64 et Xwayland dans Mutter, Blood 0.0.22 (22a8a91f). Les [commandes de résolution](../apps/blood-cli/examples/hud-shortcuts.jsonl) ont été exercées pour les huit actions et quatre phases (repos, sélection, compte à rebours, enregistrement). Huit couples ont renvoyé la commande du contrôle correspondant, les 24 autres ont été refusés. Les raccourcis locaux sont envoyés à la fenêtre au premier plan.

| Raccourci du profil de démonstration | Résultat observé |
|---|---|
| Ctrl+Maj+1, 2 et 3 | [Recorder](preview/hud-mode-studio.png), [Screenshot](preview/beam-screenshot.png) et [Instant](preview/hud-mode-instant.png) |
| Ctrl+Maj+4 | [Préparation du seul écran](preview/hud-mode-display.png) |
| Ctrl+Maj+5 | [Sélection de zone](preview/hud-mode-area.png) |
| Ctrl+Maj+6 | [Sélection de fenêtre après Flèche droite](preview/hud-mode-highlight.png) puis [validation par Entrée](preview/hud-mode-window-confirm.png) |
| Ctrl+Maj+7 | [Confirmation de zone](preview/hud-mode-accept.png), puis Entrée ouvre le [décompte](preview/hud-mode-timer.png) |
| Ctrl+virgule | Ouverture des préférences en 720 × 680, puis retour avec Échap |

Le profil de démonstration affecte les sept premiers accords par JSON. Les six premiers sont libres par défaut et la zone se confirme normalement avec Entrée. Après modification, Entrée seule ne confirme plus la zone (zéro pixel différent dans les deux captures successives). Elle reste fixe dans la barre de préparation et le sélecteur de fenêtres. Références [HUD](../apps/desktop/src/components/hud/HUD.vue), [zone](../apps/desktop/src/components/hud/region/ScreenRegionOverlayApp.vue), [préparation](../apps/desktop/src/components/hud/recorder/CapturePreparationBar.vue) et [sources](../apps/desktop/src/components/hud/source-picker/SourcePicker.vue).

Le rappel Quick Snip affiche la [combinaison personnalisée](preview/hud-mode-custom.png) ou [aucune touche](preview/hud-mode-empty.png) selon les préférences. Ce libellé ne lance pas une capture de zone. L'activation globale de Quick Snip reste à porter.

## Préférences clavier

Le 25 décembre 2026 sur Linux x86_64 avec Blood 0.0.22 (22a8a91f), Mutter et Xwayland, les deux fenêtres mesurent 720 × 680. Comparaison des rendus réels en anglais.

| Vue / Electron | Blood UI |
|---|---|
| ![Préférences Vue](preview/vue-prefs-Keyboard-Shortcuts.png) | ![Préférences Blood](preview/hud-binding-current.png) |

Les 213 identifiants sont uniques et correspondent à `configurableActions()`. Comparaison champ par champ des groupes, sections et titres traduits, contextes, types, portées, combinaisons par défaut et alias. [Contrat CLI](PROTOCOLE.md#raccourcis-configurables).

1. Dans le panneau, affecter Ctrl+Y à Settings. L'alias de Redo déclenche une [confirmation](preview/hud-binding-reassign.png). Après [réassignation](preview/hud-binding-changed.png), les préférences contiennent Ctrl+Y pour Settings et une chaîne vide pour Redo. Une liste de conflits incorrecte transmise au CLI laisse la préférence intacte.
2. [Rechercher start](preview/hud-binding-find.png), puis affecter [Ctrl+Maj+K au démarrage](preview/hud-binding-captured.png). Fermer le panneau et appuyer sur la combinaison ouvre la [préparation](preview/hud-binding-triggered.png) sans redémarrage.
3. Vérifier le hachage du fichier historique avant et après sauvegarde. Il est identique. Un identifiant inconnu déjà présent dans le fichier Blood est conservé. Un JSON corrompu reste intact avec une erreur de stockage.

Le HUD consomme les deux commandes de prise et de pause. L'éditeur lit les raccourcis à l'ouverture pour l'historique, l'export, la lecture, les deux extrémités, la suppression, la scission et la duplication. Leur exécution n'a pas encore été vérifiée individuellement. Les 213 lignes du panneau ne prouvent pas 213 comportements actifs.

Sur le clavier américain de cette session X11, la saisie de [Ctrl+Maj+2](preview/hud-binding-number.png) conserve le chiffre malgré le symbole @ fourni par le SDK. Le [bouton de restauration](preview/hud-binding-restored.png) rétablit CommandOrControl+virgule. [Maj+F10](preview/hud-binding-menu.png) ouvre les actions et [Clear shortcut](preview/hud-binding-menu-cleared.png) enregistre une chaîne vide. Le clic droit physique simulé via XTest est resté sans effet sur cette version du SDK Linux ([Blood #168](https://github.com/anomalyco/blood/issues/168)). Le menu Blood est inséré sous la ligne et décale les entrées suivantes.

Les états de focus, la barre de défilement, le bas de la navigation, la boîte de conflit, le défilement après modification et certains espacements diffèrent encore. Les dispositions non américaines et les gestes à modificateur seul restent à vérifier.

## Modifications concurrentes des réglages

Sur le même bureau, ouvrir le panneau puis écrire via le CLI une cadence de 48 images/s, un décompte de 8 s, la visibilité auto-fade et le curseur séparé. Activer le curseur réel dans le panneau et fermer. Les trois premières valeurs sont conservées et le mode séparé est désactivé. Les champs inconnus à la racine et sous recordingBar subsistent. Après une deuxième modification du CLI (24 images/s et curseur réel désactivé), basculer deux fois Always on top puis fermer conserve les nouvelles valeurs. Un changement effectif du même champ par les deux clients donne priorité au dernier enregistrement.

## Raccourcis du HUD

Le 25 décembre 2026 sur Linux x86_64, Blood 0.0.22, le [consommateur autonome](examples/hotkeys/main.blood) compilé avec 895c4309 a produit `keysym=107 mask=3 VK=75 Carbon=40`. Le bureau compilé avec 22a8a91f a tourné sous Mutter et Xwayland sur un écran virtuel 1280 × 900. Aucun micro, son système ou périphérique caméra dans ce scénario.

Avec le focus dans une autre fenêtre X11, après réassignation dans les préférences historiques, Alt+Maj+R a laissé le lanceur intact. Ctrl+Maj+K a ouvert la [préparation](preview/hud-key-prep.png), lancé puis annulé le compte à rebours. La tentative suivante a démarré la [prise](preview/hud-key-live.png). Ctrl+Maj+J a déclenché [pause](preview/hud-key-pause.png) puis [reprise](preview/hud-key-resume.png). Ctrl+Maj+K a [rétabli le lanceur](preview/hud-key-stop.png). Le manifeste final contient une session de 7,013 s. FFprobe lit deux segments H.264 de 2,217 et 3,100 s. Les chemins historiques et raw_footage désignent les mêmes inodes.

Sur l'adaptateur seul, une seconde réservation concurrente échoue et réussit après libération. Un maintien de 900 ms a donné une seule activation avec Verr Maj et Verr Num désactivés, chacun séparément puis ensemble. Voir le [contrat des touches et dispositions](../blood-pkg/blood-hotkeys/README.md).

Les [requêtes JSON](../apps/blood-cli/examples/hud-shortcuts.jsonl) lisent les préférences et résolvent une intention sans lancer la capture. Une valeur vide reste vide. La pause au repos renvoie `invalid-transition`. Les fenêtres modales, les changements de disposition à chaud, les conflits avec le bureau, Wayland natif, Windows et macOS restent à valider.

### Suivi amont Blood

| Sujet | Piste proposée aux mainteneurs |
|---|---|
| [Exclusion des fenêtres flottantes #4733](https://github.com/anomalyco/blood/issues/4733) | Déclarer la capacité du backend avant la capture et masquer les fenêtres si nécessaire |
| [Import GPU #4288](https://github.com/anomalyco/blood/issues/4288#issuecomment-8049276790) | Import DMA-BUF BGRA8, synchronisation et signal de libération au producteur |
| [Raccourcis Linux #165](https://github.com/anomalyco/blood/issues/165#issuecomment-8049264069) | Réservations X11 vérifiées et portail pour les bureaux Wayland compatibles |
| [Polices variables #330](https://github.com/anomalyco/blood/issues/330#issuecomment-8049258077) | Contrôler les graisses avec des instances statiques de référence |
| [Sélecteur de fichiers #171](https://github.com/anomalyco/blood/issues/171#issuecomment-8049264474) | Utiliser le portail et distinguer annulation et indisponibilité |

## Téléprompteur sous Linux

Le HUD ouvre un lecteur flottant de 640 × 400. Coller le script avec Ctrl+V dans la fenêtre, prévisualiser avec Lecture, puis choisir « Use script » pour la prise suivante. Le [contrat JSON](PROTOCOLE.md#téléprompteur) permet de préparer le même fichier v1 dans le dossier de session.

**Sur X11, la capture plein écran peut inclure le texte du téléprompteur et la barre d’enregistrement.** [Images successives extraites du H.264](preview/x11-fullscreen-reader.png). La première seconde seule ne permettait pas de détecter ce problème. Sur Linux, la prévisualisation affiche un avertissement avant activation.

Sur le bureau Xwayland isolé de 1280 × 900, une prise de zone a capturé le rectangle (40, 150) de 610 × 500. Le lecteur a occupé le rectangle (666, 0) de 614 × 400. Les 194 images H.264 décodées montrent le même fond bleu. Vérification avec un seul écran à échelle 1. Le sélecteur réserve 16 points de marge et refuse une zone laissant moins de 240 × 140 pour le lecteur. Le placement multi-écran, les autres échelles, Wayland natif et la protection des fenêtres Windows et macOS restent à valider.

## Chemin de capture

Le CLI Blood conserve la séparation des responsabilités de [Beam côté capture](../packages/capture/src/screen/). Le processus hôte accorde un périphérique ou un fichier. Le JSON choisit le cadrage, la durée et le backend. Les adaptateurs rendent les images en mémoire CPU. La publication passe par un fichier temporaire privé puis un lien sans écrasement. Une erreur de sélection, de permission ou de format ne déclenche aucun deuxième backend.

## Appels

Le processus reçoit une ligne par requête. Définir les variables dans le processus qui lance le CLI. Une prise utilise un chemin `BEAM_OUTPUT` neuf, local et sans caractère `%`. La commande de découverte ne démarre pas la caméra.

```jsonl
{"id":"devices","command":"camera-discover"}
{"id":"still","command":"camera-screenshot","width":640,"height":480}
{"id":"take","command":"camera-record-async","backend":"native","width":1280,"height":720,"durationMs":3000}
{"id":"state","command":"capture-poll","jobId":"take"}
{"id":"end","command":"capture-wait","jobId":"take"}
```

Donner un fichier distinct à la photo et à la vidéo, dans deux lancements. Une réponse à `capture-poll` qui contient déjà le résultat final consomme ce résultat. `capture-wait` attend puis le consomme. Une seule prise peut être en cours. Les appels de scène restent disponibles pendant la prise. La fermeture de l’entrée attend la fin de la tâche.

| Hôte | Caméra avec `BEAM_CAMERA_ID` | Écran ou zone avec `BEAM_SCREEN_ID` | Fenêtre avec `BEAM_WINDOW_ID` | Lecture vidéo |
|---|---|---|---|---|
| Linux X11, y compris Cinnamon sous X11 | Chemin V4L2 exact de la découverte | Numéro du serveur X local, écran racine 0 | `numéro:XID` en décimal, Composite | GStreamer |
| Wayland, dont Hyprland et Cinnamon en session Wayland | Même interface V4L2 | `portal` | `portal`, si proposé | GStreamer |
| Windows | Lien symbolique Media Foundation | Nom GDI du moniteur, éventuellement préfixé par `wgc:monitor:` | HWND décimal ou `wgc:window:` suivi du HWND hexadécimal | Media Foundation |
| macOS | uniqueID AVFoundation | CGDirectDisplayID décimal | CGWindowID décimal | AVAssetImageGenerator |

Le numéro X11 historique `BEAM_X11_NUMBER` est également reconnu. Sous Wayland, le portail demande le consentement au bureau. Il peut proposer uniquement des moniteurs. Le backend natif refuse le chemin XCB dans une session déclarée Wayland. Les pixels viennent de la source autorisée, sans accès global au bureau. L’import PipeWire accepte les plans uniques MemFd et MemPtr, sans DMA-BUF. Un portail ou un compositeur incompatible peut donc refuser la prise. La commande `discover` liste les sources autorisées par l’hôte. Les sélections du portail ne fournissent leurs dimensions qu’après consentement.

```jsonl
{"id":"area","command":"screen-record","target":"area","x":32,"y":16,"width":1280,"height":720,"durationMs":5000,"cursor":true}
{"id":"monitor","command":"screen-screenshot","target":"screen","width":1920,"height":1080,"cursor":false}
{"id":"window","command":"screen-record-async","target":"window","width":800,"height":600,"durationMs":1000}
{"id":"collect","command":"capture-wait","jobId":"window"}
{"id":"frame","command":"video-frame","timeMs":1500,"width":640,"height":360}
```

Chaque prise distincte demande sa propre destination. Pour `screen`, fournir les dimensions de l’écran en pixels avec origine zéro. Pour `area` et `window`, les coordonnées sont locales à la source. Une fenêtre peut être recadrée. La valeur par défaut est `area`. Les dimensions sont obligatoires et limitées à 8192 par axe. Une image écran tient dans 64 Mio. Les photos et `video-frame` écrivent un PNG. La vidéo minutée MP4 H.264 exige des dimensions paires, 500 à 60000 ms et utilise une cadence de sortie de 30 images/s. Le rythme est piloté par l’horloge du processus. Les timestamps natifs ne sont pas encore utilisés pour la synchronisation multipiste.

`video-frame` lit le fichier local de confiance `BEAM_INPUT` indépendamment du montage. `frame-render` compose une image de la timeline active. L’aperçu utilise au plus 96 images RGBA de 640 × 360 par média de 40 ms à 60 s. Il consomme jusqu’à 84,375 Mio par proxy avant transfert à Blood UI. Le chargement de toutes les textures reste à remplacer pour les longues vidéos. Le suivi GPU est dans [Blood #4288](https://github.com/anomalyco/blood/issues/4288).

## Backends et limites

- La capture utilise `native` par défaut. FFmpeg encode les images reçues sur stdin. Un hôte peut demander explicitement `"backend":"ffmpeg"` pour une caméra ou un écran. Ce chemin utilise les périphériques [FFmpeg](https://ffmpeg.org/ffmpeg-devices.html) et une autre convention de sélection sur Windows et macOS. Nom DirectShow pour la caméra Windows, `desktop` pour son écran, index AVFoundation pour l’écran macOS, UID pour la caméra macOS si la version installée le permet. Le repli écran Linux est réservé à X11. Les anciennes commandes `x11-*` utilisent toujours FFmpeg.
- La lecture vidéo de l’application utilise les API natives par défaut. `BEAM_VIDEO_BACKEND=ffmpeg` active l’ancien proxy. La sonde de média et l’export nécessitent toujours ffprobe et FFmpeg.
- Le service [Frames](../blood-pkg/blood-webcam/frames.blood) expose format, capacité, taille réelle, séquence et temps éventuel. Le consommateur possède le tampon. Les couches Blood ferment les sessions à la sortie du bloc. Les caméras demandent une résolution exacte à 30 Hz. V4L2 accepte MJPEG ou YUYV, Media Foundation accepte NV12 compact, YUY2 ou MJPEG, AVFoundation produit BGRA. Les caméras qui ne proposent pas ces modes peuvent échouer. La sélection de fréquence et l’inventaire complet des formats restent à porter. Les références [Nokhwa](https://docs.rs/nokhwa/0.10.11/nokhwa/) et [v4l](https://docs.rs/v4l/0.14.0/src/v4l/io/mmap/stream.rs.html) servent à comparer les appels. Aucune crate Rust liée.
- Les autorisations caméra et écran sur Mac doivent exister avant la prise. Prévoir la description d’usage caméra dans le bundle. Les fenêtres sont recadrées après lecture du tampon, conformément aux [limites de sourceRect](https://developer.apple.com/documentation/screencapturekit/scstreamconfiguration/sourcerect).
- Les appels SDK C et Objective-C sont confinés à [os](../blood-pkg/os/). Les implémentations WGC, ScreenCaptureKit, portail et PipeWire sont regroupées dans `os/blood-screen`. Leur extraction en paquets indépendants, les encodeurs matériels, le curseur séparé, la récupération complète après interruption et les validations matérielles restent ouverts.

## Validation du 24 décembre 2026

Sur Fedora 44 x86-64, le CLI a énuméré deux périphériques V4L2 sans activer de caméra. Un périphérique absent a renvoyé `device-unavailable`. Le bureau virtuel Mutter et son serveur XWayland isolé ont exercé XCB, Composite et XFixes avec le fichier [BeamDemo.webm](../docs/assets/BeamDemo.webm). Le flux XCB a produit un PNG 940 × 760, une image de fenêtre 640 × 360 et des vidéos de 45 et 90 images en 1,5 et 3 secondes. Cette exécution isolée a utilisé une session déclarée X11. Elle ne valide ni le portail ni une session Xorg physique. La [capture de l’application](preview/native-linux.png) montre le proxy GStreamer.

Les sources C Windows ont été compilées et liées ensemble en DLL x64 par Clang 22 et MinGW. Le CLI Windows a également été lié en PE x64 depuis Linux. Ce binaire expérimental reste à lancer sur Windows. Le CLI a généré du code intermédiaire LLVM pour Windows x64 et macOS 15 arm64. Il manque la compilation des fichiers Objective-C avec un SDK Apple, le lien sur Mac, l’exécution sur les deux OS, les prises sur caméra physique, les essais de permission et les mesures de latence sur matériel.

## Sessions et audio

Le client [CaptureEngine](../apps/desktop/electron/capture/capture-engine.cjs) peut lancer le binaire expérimental via `BEAM_CAPTURE_ENGINE` avec un chemin absolu. Le paquet distribué garde son moteur habituel. Utiliser la valeur de [userPaths.studioProjects](../apps/desktop/electron/storage/user-paths.cjs) comme racine. Elle se termine par `Beam/user/projects/studio` sous le dossier vidéo fourni par Electron, ou par `projects/studio` sous une racine d’enregistrement personnalisée. Le client et le CLI échangent des lignes JSON sur les flux standard. Conserver le même processus pour toute la session. Attendre la réponse de chaque commande.

| Ressource | Autorisation de l’hôte |
|---|---|
| Projets | `BEAM_RECORDINGS` doit correspondre exactement à `config.recording.outputRoot`. Choisir un dossier local privé. |
| Catalogue | `BEAM_SCREEN_DISCOVERY=1`. Sous X11, fournir le numéro du serveur avec `BEAM_X11_NUMBER`. Sous Wayland, utiliser `BEAM_SCREEN_ID=portal`. |
| Micro | `BEAM_MIC_OUTPUT` indique un nouveau fichier WAV. Pour remplacer l’entrée par défaut, fixer `BEAM_MIC_ID` à un identifiant issu de `microphone-discover`. |
| Son système | `BEAM_SYSTEM_OUTPUT` indique un autre fichier WAV. Le service capte la sortie par défaut. |
| Caméra | `BEAM_CAMERA_ID` sélectionne le périphérique de `camera-discover`. Ajouter `"camera":true` dans la configuration pour une piste 640 × 480 à 30 images/s. |

Les deux chemins WAV autorisent les entrées audio. Seules les commandes autonomes `microphone-record` et `system-audio-record` y publient le résultat. Une session écrit ses pistes sous le dossier projet. Les droits de l’OS restent nécessaires. La commande `permissions` indique le statut de capture d’écran. Elle ne demande pas l’accès. Sur macOS, accorder au préalable l’accès dans les réglages système. Le portail demande la sélection au moment de la préparation.

Dans cet exemple, remplacer la racine et l’identifiant par ceux de l’hôte et de la réponse à `discover`. Pour Wayland, remplacer l’objet `screen` par `{"mode":"portal","kind":"monitor"}` ou `{"mode":"portal","kind":"window"}`. La région facultative utilise des fractions de la source. Une sélection de fenêtre par portail exclut la région.

```jsonl
{"id":"d","command":"discover"}
{"id":"p","command":"prepare","config":{"projectId":"230682c8-cbe4-476d-af3a-a5c42ec22151","screen":{"mode":"source","sourceId":"x11:monitor:1266:238"},"systemAudio":{"mode":"default-output"},"microphone":true,"cursor":{"mode":"embedded"},"recording":{"outputRoot":"/tmp/beam-demo/projects","targetFps":60},"failurePolicy":"continue-without-optional-tracks"}}
{"id":"a","command":"start"}
{"id":"s","command":"status"}
{"id":"m","command":"microphone-mute"}
{"id":"u","command":"microphone-unmute"}
{"id":"b","command":"pause"}
{"id":"r","command":"resume"}
{"id":"z","command":"stop"}
```

- `cancel` annule avant le démarrage. `discard` supprime la prise. La politique `fail-fast` interrompt la prise sur erreur. Avec `continue-without-optional-tracks`, inspecter les avertissements du manifeste et les états de piste. L’écran est obligatoire.
- Pour lire un niveau hors session, utiliser successivement `start-microphone-preview`, `microphone-preview-level`, `stop-microphone-preview` ou remplacer `microphone` par `system-audio`. Pendant l’enregistrement, interroger directement les niveaux des pistes. La préparation libère les préécoutes autonomes.
- L’index `project.json` référence les sessions par chemin relatif. Chaque reprise crée un segment supplémentaire dans `session-<uuid>/{screen,camera,microphone,system-audio}`. Vidéo H.264 MP4, audio PCM flottant stéréo 48 kHz WAV. Le manifeste provisoire `manifest.partial.json` laisse place à `manifest.json` à la fin. Les journaux `timing.jsonl` et `health.jsonl` utilisent les mesures de segment. La réparation d’un MP4 interrompu reste ouverte.
- Les commandes minutées `screen-record-async` avec `microphone` et `systemAudio` à vrai peuvent produire un MP4 contenant deux pistes AAC. Elles ont leur propre cycle de tâches.
- Les adaptateurs audio utilisent PipeWire sous Linux, WASAPI sous Windows, CoreAudio et ScreenCaptureKit sous macOS. Le démarrage partagé et la clôture utilisent l’horloge monotone. Le plafond est de trois heures par segment. Pour préserver la durée si l’encodeur prend du retard, le service répète la dernière image reçue pour les créneaux manqués. Un retard supérieur à cinq secondes interrompt la pompe vidéo. La dérive matérielle, le changement de périphérique en direct et le curseur indépendant restent à traiter.
- Comme le modèle Rust, le CLI accepte `excludedProcessId` envoyé par Electron sans en faire un filtre de confidentialité. Sur les écrans macOS, le pont ScreenCaptureKit filtre les identifiants décimaux de `excludedWindowHandles`, le Dock avec `hideTaskbar` et les fenêtres du Finder au niveau des icônes avec `hideDesktopIcons`. Ces filtres de bureau ne concernent pas les captures de fenêtre individuelle sur Mac. Les autres OS refusent ces options. Vérifier le résultat sur Mac avant de compter sur le masquage.

## Bibliothèque Blood

Le HUD et l’éditeur indexent au démarrage les projets du dossier par défaut et du dossier actif de Beam. La commande JSON `{"id":"layout","command":"library-migrate"}` utilise `BEAM_USER_DIRECTORY` et renvoie le nombre de projets ignorés sur erreur. Les anciens dossiers uniquement présents dans l’historique ne sont pas modifiés.

Dans chaque projet, `settings/blood-layout-v3.json` référence le document original et liste les sessions. Le manifeste reste dans le dossier de session d’origine. Les données finalisées sont accessibles par liens physiques dans `raw_footage/<session>/` et `sidecar/<session>/`. Les fichiers partagent le même contenu sur disque, toute modification en place affecte les deux chemins. La migration conserve les chemins et les identifiants historiques. Elle exige un système de fichiers compatible avec les liens physiques. En cas de conflit, de session incomplète ou de lien impossible, vérifier le projet avant de relancer. Les fichiers déjà liés restent en place.

Les captures à plat `Beam-<nombre>.png` reçoivent un dossier UUID avec `screenshot.json` v1 et `source.png`. Les originaux restent accessibles. Le lanceur suit le dossier actif pour les nouvelles prises, sauf remplacement explicite par `BEAM_RECORDINGS` ou `BEAM_SHOTS`.

## Niveaux audio du HUD

Le lanceur (14 px) et la préparation (24 px) lisent les niveaux par JSON dans un processus de préécoute distinct. Une seule requête est en vol. Le HUD interroge le micro choisi au plus toutes les 16 ms et la sortie Linux toutes les 200 ms. Les couleurs changent au-dessus de 40 % et de 75 %. La hauteur suit une interpolation de 60 ms, sauf si les animations sont réduites. La sortie système utilise la crête PCM. Le micro analyse les 128 dernières trames stéréo, avec une fenêtre de Blackman, un lissage spectral de 0,6 et une moyenne sur les 64 bandes quantifiées. L’interface applique le même lissage final que Vue (35 % du niveau précédent et 65 % de la cible).

[Mesures Web Audio et Blood](preview/microphone-spectrum.json) sur 18 blocs numériques à 48 kHz, dont une impulsion, une valeur constante et leurs décroissances. La cible avant interpolation est identique sur ces blocs dans Chrome 152 et dans le consommateur autonome Blood. Le rythme de rafraîchissement, les traitements du pilote, la conversion du signal physique et le rendu de chaque image restent à comparer. Le CLI a aussi relu une source virtuelle PipeWire silencieuse. Les deux commandes de niveau ont renvoyé zéro. Le pont WASAPI a été compilé vers un objet Windows x86-64. Les nouveaux chemins macOS et Windows n’ont pas été exécutés.

Sur un serveur PipeWire privé avec une entrée virtuelle BeamMic et une sortie BeamSink, le graphe a montré deux flux de préécoute. Après sélection d’un micro inexistant, seule la sortie est restée ouverte. Après redémarrage puis `prepare`, les deux flux ont disparu. Même vérification après l’enregistrement autonome du micro et la fermeture du CLI.

Depuis le HUD sous Xwayland isolé, sélection BeamMic et sortie par défaut, Entrée, décompte de deux secondes, arrêt et retour au lanceur. Le manifeste final indique trois pistes terminées. FFprobe a lu 3,116667 s de H.264 en 1280 × 900 et deux pistes WAV PCM flottant stéréo à 48 kHz de 3,101 s chacune. Les entrées étaient silencieuses. L’écart de durée de 15,667 ms ne mesure pas la synchronisation acoustique. Après intégration du calcul spectral, une seconde prise isolée a donné deux WAV de 3,148667 s et une vidéo de 3,15 s. La capture des niveaux colorés utilise deux valeurs JSON de démonstration (0,63 et 0,93). Les images avant et après annulation du décompte par Échap sont identiques dans cette configuration. Le matériel physique, Windows et macOS restent à vérifier.

## Préparation et visibilité

Sur le bureau X11 isolé, le lanceur a énuméré deux entrées caméra et deux micros. Le choix du second micro dans la zone est resté visible en préparation. Dans un autre essai, le premier micro et la sortie système ont été sélectionnés dans la barre. Le JSON envoyé à `prepare` contenait le bon identifiant PipeWire et `default-output`. Un intermédiaire a remplacé le dossier de sortie par un chemin non autorisé pour interrompre la commande avant la prise. La validation a refusé un appareil inconnu et un appareil hors autorisation. Ces essais ne mesurent ni le signal ni la synchronisation. [Captures](preview/README.md).

Les réglages d’enregistrement proposent le démarrage automatique ou « When I’m ready ». Le mode manuel ouvre une barre de préparation de 763 × 88 après sélection, élargie en fonction du nom des appareils. Entrée confirme et lance le décompte. Échap annule. Les paramètres du HUD et le [CLI](PROTOCOLE.md#préférences-denregistrement) partagent les mêmes fonctions de lecture et d’écriture. Les sources restent les appareils autorisés au lancement du processus.

La barre active reprend les modes `always`, `auto-fade` et `hover-only` de `recordingBar.visibility`. Le dernier est le défaut Linux. Sur X11 isolé, le canal alpha maximal de la fenêtre a suivi 0 → 255 → 0 en entrant puis en sortant. En mode atténué, le style de la barre utilise 0,15 et les pixels composés ont atteint 99 → 255 → 99. Une barre visible peut toujours entrer dans une capture plein écran.

Le calcul réserve la zone capturée, puis place la barre active, le lecteur et enfin la bulle caméra. Si la bulle ne tient pas, seul son aperçu est désactivé. Si la barre ne tient pas, elle reste accessible sur le bureau et peut être incluse dans l’enregistrement. La sélection par carte sans coordonnées fiables ne garantit aucune exclusion.

Vérification sous Xwayland isolé sur fond bleu avec une région de 1190 × 724 à (40, 170). La barre de 352 × 88 est restée à (459, 66) après une tentative de déplacement vers la prise. Les deux segments avant et après pause comportaient 280 et 119 images décodées, avec un seul contenu par segment. Autre essai avec une mire synthétique injectée dans la réponse caméra et la capture d’écran réelle de la session isolée. La bulle de 200 × 152 est restée à (537, 720) avant et après reprise. Cet essai ne valide pas le matériel caméra.

## HUD flottant

Après [compilation du client et du moteur](BUILD.md), lancer `WGPU_SDK=/chemin/vers/wgpu bash scripts/blood/hud-linux.sh`. L’exécutable sans média ouvre le HUD. Le lanceur utilise X11 ou XWayland pour les panneaux si un serveur X est disponible. La session Wayland continue à capturer via le portail et PipeWire. Le lanceur conserve le backend normal de l’éditeur si `BEAM_INPUT` est défini. `BEAM_HUD_BACKEND=wayland` laisse Blood UI choisir le backend Wayland. Les compositeurs sans layer-shell gardent la main sur le placement des fenêtres Wayland ordinaires.

- La barre, le sélecteur et la bulle caméra demandent le niveau flottant. Sur X11, les trois fenêtres ont exposé `_NET_WM_STATE_ABOVE` et `_NET_WM_STATE_STICKY`. Sous Mutter, la barre et la bulle sont restées au-dessus de la fenêtre active. La barre a perdu STICKY après redimensionnement. La présence sur tous les bureaux virtuels dépend du gestionnaire de fenêtres. Ces propriétés ne garantissent pas le masquage du HUD dans l’enregistrement.
- Le lanceur propose les dossiers `studio` et `screenshot` sous `Beam/user/projects` dans le dossier vidéo XDG. `BEAM_RECORDINGS` et `BEAM_SHOTS` permettent de les remplacer. Micro, son système et caméra sont désactivés à l’ouverture. Le lanceur Linux permet de choisir une caméra énumérée avec `BEAM_CAMERA_SELECTION=1`. Une valeur explicite de `BEAM_CAMERA_ID` limite le choix à cet appareil. On peut déplacer la barre avec sa poignée.
- Les boutons écran et fenêtre ouvrent une rangée de sources. Recherche par nom ou dimensions, défilement, flèches, Entrée et Échap. Les sources directes reçoivent une miniature par `source-preview`. Sous Wayland, le portail demande le choix final à la prise et ne fournit pas de miniatures avant autorisation.
- Le bouton zone ouvre un cadre sur l’écran. Glisser à l’extérieur pour redessiner, à l’intérieur pour déplacer, aux coins pour redimensionner. Le menu propose le plein écran et six tailles. Entrée déclenche la prise, Échap ferme le menu ou annule la sélection. La carte reste disponible si le système refuse le positionnement. Sur le portail, partager le même écran que celui du cadre.
- La roue dentée ouvre les préférences. Les changements prennent effet à la fermeture. Par défaut, le délai est de trois secondes et le curseur réel est masqué. Le minuteur de la barre alterne entre 0, 3, 5 et 10 secondes. Le panneau permet de choisir de 0 à 10 secondes par pas de 1. Le lanceur place `blood-capture.json` et `blood-cursor.json` sous `BEAM_USER_DIRECTORY` (par défaut le dossier vidéo XDG suivi de `Beam/user`). Au premier lancement sans fichier Blood, le HUD lit les champs compatibles de `preferences.json` et laisse ce fichier intact.
- L’onglet Video editor affiche le pointeur par défaut des sept packs intégrés et des packs déjà importés sous `media/cursors/<id>/pack.json`. Sur X11, « Editable cursor » enregistre la position du pointeur dans une piste séparée. L’ouverture du segment vidéo utilise le décalage temporel du manifeste et les échantillons de `cursor/telemetry.json` v2. Le pack et son point actif sont appliqués à l’aperçu et à l’export PNG ou MP4. Un curseur déjà incrusté ne peut pas être remplacé. La capture séparée des clics et des formes reste à porter. Pour une installation hors dépôt, `BEAM_RESOURCE_ROOT` désigne la racine contenant `public` et le manifeste sous `apps/desktop/src/components/editor/properties/cursor`. Le HUD ne télécharge aucun thème et ne modifie pas le pointeur système.
- Limites des préférences natives par rapport à Electron : les raccourcis sont consultables, la bibliothèque ne propose pas encore d’import de dossier, et il manque notamment les thèmes complets, le lancement à l’ouverture de session, les chemins configurables, le zoom à la frappe et les mises à jour.
- Pendant la prise, la barre affiche le temps actif et permet de suspendre, reprendre, couper le micro et terminer. Si la caméra est activée, la fenêtre flottante demande les dernières images depuis la piste en cours. L’aperçu est distinct de la piste caméra du projet. La capture d’écran peut également inclure les fenêtres flottantes si la plateforme ne les exclut pas.
- La commande `screen-snapshot` écrit un nouveau PNG avec le paquet Blood `image`. Elle utilise le champ `source` du catalogue et accepte une région normalisée. L’appel `camera-preview-frame` en cours de prise demande une image pour la prochaine lecture. Une réponse vide indique qu’aucune image n’est encore prête. Les données en base64 ne sont pas incluses dans le manifeste.

```jsonl
{"id":"catalog","command":"discover"}
{"id":"shot","command":"screen-snapshot","source":"portal:monitor","cursor":false,"region":{"x":0.1,"y":0.2,"width":0.5,"height":0.5}}
```

[Captures des fenêtres Blood UI](preview/README.md#hud-blood-24-décembre-2026).

Sur X11 isolé le 24 décembre 2026, une prise à 30 i/s avec deux entrées PipeWire virtuelles silencieuses et pointeur séparé a produit deux MP4 et quatre WAV après pause et reprise. Le manifeste final indique une prise terminée. Cette vérification ne mesure pas la dérive sur une longue prise ni la qualité sonore.

WGC calcule la capacité à la création et au redimensionnement à partir de la surface BGRA entière. Le budget de 64 Mio est borné entre une et trois images. Compilation croisée de l’objet C avec Clang 22 et MinGW, sans exécution Windows. Le transfert vers FFmpeg reste synchrone. La file asynchrone, le traitement des blocages et les sorties de plus de 16 777 216 pixels restent ouverts.
