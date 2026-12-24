# Index des 52 bibliothèques

[Plan](README.md) · [Moteur et applications](HOTES.md)

Chaque lien mène aux cases à cocher du paquet. Le statut distingue le code présent des cases de parité validées. Les dépendances désignent des besoins fonctionnels. Le moteur injecte les adaptateurs, sans forcer une dépendance aux trois OS dans chaque manifeste.

49 manifestes de bibliothèques, dont 37 correspondent directement aux 52 noms du plan. Les autres sont [blood-x11-hotkeys](../blood-pkg/os/blood-x11-hotkeys/), [blood-teleprompter](../blood-pkg/blood-teleprompter/), [blood-editor-settings](../blood-pkg/blood-editor-settings/), [blood-audio-input](../blood-pkg/blood-audio-input/), [blood-capture-clock](../blood-pkg/blood-capture-clock/), [blood-disk](../blood-pkg/os/blood-disk/), [blood-camera-input](../blood-pkg/blood-camera-input/), [blood-ffmpeg-devices](../blood-pkg/os/blood-ffmpeg-devices/), [blood-video-reader](../blood-pkg/os/blood-video-reader/), [blood-x11-panel](../blood-pkg/os/blood-x11-panel/), [blood-library](../blood-pkg/blood-library/) et [blood-cursor-packs](../blood-pkg/blood-cursor-packs/). Ce décompte ne mesure pas la parité. [Validation des sources natives](CAPTURE.md).

| Paquet cible | Lot | État du portage |
|---|---|---|
| [blood-annotations](lots/05-montage.md#blood-annotations) | Composition, rendu et montage | [Formes, surlignage et recadrage](../blood-pkg/blood-annotations/) |
| [blood-audio](lots/04-media.md#blood-audio) | Média, transcription et export | [Forme d’onde](../blood-pkg/blood-audio/) |
| [blood-avfoundation](lots/02-plateformes.md#blood-avfoundation) | API natives et codecs | [Capture caméra macOS](../blood-pkg/os/blood-avfoundation/) |
| [blood-camera](lots/01-fondations.md#blood-camera) | Fondations | [Géométrie du plan et interpolation du zoom](../blood-pkg/blood-camera/) |
| [blood-captions](lots/04-media.md#blood-captions) | Média, transcription et export | À porter |
| [blood-color](lots/01-fondations.md#blood-color) | Fondations | [Implémentation partielle](../blood-pkg/blood-color/) |
| [blood-composition](lots/05-montage.md#blood-composition) | Composition, rendu et montage | [Implémentation partielle](../blood-pkg/blood-composition/) |
| [blood-coreaudio](lots/02-plateformes.md#blood-coreaudio) | API natives et codecs | [CoreAudio et ScreenCaptureKit, SDK à vérifier](../blood-pkg/os/blood-coreaudio/) |
| [blood-cursor](lots/03-capture.md#blood-cursor) | Capture et entrées | [Positions X11 et lecture v2](../blood-pkg/blood-cursor/README.md) |
| [blood-d3d11](lots/02-plateformes.md#blood-d3d11) | API natives et codecs | [Intégré à blood-screen, extraction en attente](../blood-pkg/os/blood-screen/) |
| [blood-effects](lots/05-montage.md#blood-effects) | Composition, rendu et montage | À porter |
| [blood-encoder](lots/04-media.md#blood-encoder) | Média, transcription et export | [Implémentation partielle](../blood-pkg/blood-encoder/) |
| [blood-export](lots/04-media.md#blood-export) | Média, transcription et export | [Graphe FFmpeg mono-piste](../blood-pkg/blood-export/) |
| [blood-ffmpeg](lots/02-plateformes.md#blood-ffmpeg) | API natives et codecs | [Construction des arguments de prise sous Linux](../blood-pkg/blood-ffmpeg/) |
| [blood-geometry](lots/01-fondations.md#blood-geometry) | Fondations | [Transformations, DPI et recadrage](../blood-pkg/blood-geometry/) |
| [blood-history](lots/01-fondations.md#blood-history) | Fondations | [Historique et snapshots v1](../blood-pkg/blood-history/) |
| [blood-hotkeys](lots/03-capture.md#blood-hotkeys) | Capture et entrées | [Réservation X11](CAPTURE.md#raccourcis-du-hud) |
| [blood-icons](lots/06-interface.md#blood-icons) | Fenêtres et bibliothèque d’interface | [Chargement SVG](../blood-pkg/blood-icons/) |
| [blood-input](lots/03-capture.md#blood-input) | Capture et entrées | À porter |
| [blood-liquid-glass](lots/06-interface.md#blood-liquid-glass) | Fenêtres et bibliothèque d’interface | [Styles Blood UI expérimentaux](../blood-pkg/blood-liquid-glass/) |
| [blood-media-foundation](lots/02-plateformes.md#blood-media-foundation) | API natives et codecs | [Capture caméra Windows](../blood-pkg/os/blood-media-foundation/) |
| [blood-microphone](lots/03-capture.md#blood-microphone) | Capture et entrées | [Sélection et rampe de gain](../blood-pkg/blood-microphone/) |
| [blood-motion](lots/01-fondations.md#blood-motion) | Fondations | [Ressorts, trajectoires et mouvement réduit](../blood-pkg/blood-motion/) |
| [blood-muxer](lots/04-media.md#blood-muxer) | Média, transcription et export | [Implémentation partielle](../blood-pkg/blood-muxer/) |
| [blood-permissions](lots/03-capture.md#blood-permissions) | Capture et entrées | À porter |
| [blood-pipewire](lots/02-plateformes.md#blood-pipewire) | API natives et codecs | [Audio natif, vidéo dans blood-screen](../blood-pkg/os/blood-pipewire/) |
| [blood-portal](lots/02-plateformes.md#blood-portal) | API natives et codecs | [Intégré à blood-screen, extraction en attente](../blood-pkg/os/blood-screen/) |
| [blood-recording](lots/03-capture.md#blood-recording) | Capture et entrées | [États, cadence, flux vers encodeur](../blood-pkg/blood-recording/) |
| [blood-renderer](lots/05-montage.md#blood-renderer) | Composition, rendu et montage | [Implémentation partielle](../blood-pkg/blood-renderer/) |
| [blood-screen](lots/03-capture.md#blood-screen) | Capture et entrées | [Capture écran, fenêtre et zone](../blood-pkg/os/blood-screen/) |
| [blood-screencapturekit](lots/02-plateformes.md#blood-screencapturekit) | API natives et codecs | [Intégré à blood-screen, extraction en attente](../blood-pkg/os/blood-screen/) |
| [blood-screenshot](lots/03-capture.md#blood-screenshot) | Capture et entrées | [Implémentation partielle](../blood-pkg/blood-screenshot/) |
| [blood-scroll-capture](lots/03-capture.md#blood-scroll-capture) | Capture et entrées | À porter |
| [blood-storage](lots/01-fondations.md#blood-storage) | Fondations | [Sauvegarde et récupération Linux](../blood-pkg/blood-storage/) |
| [blood-system-audio](lots/03-capture.md#blood-system-audio) | Capture et entrées | [Préécoute et WAV](../blood-pkg/blood-system-audio/) |
| [blood-system-metrics](lots/01-fondations.md#blood-system-metrics) | Fondations | À porter |
| [blood-text](lots/05-montage.md#blood-text) | Composition, rendu et montage | À porter |
| [blood-time](lots/01-fondations.md#blood-time) | Fondations | [Horloges et conversion des timestamps](../blood-pkg/blood-time/) |
| [blood-timeline](lots/05-montage.md#blood-timeline) | Composition, rendu et montage | [Calcul temporel et géométrie des clips](../blood-pkg/blood-timeline/) |
| [blood-transcript](lots/04-media.md#blood-transcript) | Média, transcription et export | [Segments, corrections et export](../blood-pkg/blood-transcript/) |
| [blood-transitions](lots/05-montage.md#blood-transitions) | Composition, rendu et montage | À porter |
| [blood-ui](lots/06-interface.md#blood-ui) | Fenêtres et bibliothèque d’interface | [Composants de l’éditeur](../blood-pkg/blood-ui/) |
| [blood-v4l2](lots/02-plateformes.md#blood-v4l2) | API natives et codecs | [Acquisition Linux mmap](../blood-pkg/os/blood-v4l2/) |
| [blood-video](lots/04-media.md#blood-video) | Média, transcription et export | [Proxy FFmpeg de repli](../blood-pkg/blood-video/) |
| [blood-videotoolbox](lots/02-plateformes.md#blood-videotoolbox) | API natives et codecs | [Sonde matérielle de décodage](../blood-pkg/os/blood-videotoolbox/) |
| [blood-wasapi](lots/02-plateformes.md#blood-wasapi) | API natives et codecs | [WASAPI, compilation croisée](../blood-pkg/os/blood-wasapi/) |
| [blood-web-capture](lots/03-capture.md#blood-web-capture) | Capture et entrées | À porter |
| [blood-webcam](lots/03-capture.md#blood-webcam) | Capture et entrées | [Contrat de frames et incrustation](../blood-pkg/blood-webcam/) |
| [blood-wgc](lots/02-plateformes.md#blood-wgc) | API natives et codecs | [Intégré à blood-screen, extraction en attente](../blood-pkg/os/blood-screen/) |
| [blood-whisper](lots/04-media.md#blood-whisper) | Média, transcription et export | À porter |
| [blood-window](lots/06-interface.md#blood-window) | Fenêtres et bibliothèque d’interface | À porter |
| [blood-x11](lots/02-plateformes.md#blood-x11) | API natives et codecs | [Zone X11 via x11grab, PNG et MP4](../blood-pkg/os/blood-x11/) |
