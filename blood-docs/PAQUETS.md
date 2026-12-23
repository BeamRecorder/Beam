# Index des 52 bibliothèques

[Plan](README.md) · [Moteur et applications](HOTES.md)

Chaque lien mène aux cases à cocher du paquet. Le point de départ décrit le prototype à la date du plan. Les dépendances désignent des besoins fonctionnels. Le moteur injecte les adaptateurs, sans forcer une dépendance aux trois OS dans chaque manifeste.

| Paquet cible | Lot | Existant expérimental |
|---|---|---|
| [blood-annotations](lots/05-montage.md#blood-annotations) | Composition, rendu et montage | À porter |
| [blood-audio](lots/04-media.md#blood-audio) | Média, transcription et export | À porter |
| [blood-avfoundation](lots/02-plateformes.md#blood-avfoundation) | API natives et codecs | À porter |
| [blood-camera](lots/01-fondations.md#blood-camera) | Fondations | [Géométrie du plan et interpolation du zoom](../blood-pkg/blood-camera/) |
| [blood-captions](lots/04-media.md#blood-captions) | Média, transcription et export | À porter |
| [blood-color](lots/01-fondations.md#blood-color) | Fondations | À porter |
| [blood-composition](lots/05-montage.md#blood-composition) | Composition, rendu et montage | À porter |
| [blood-coreaudio](lots/02-plateformes.md#blood-coreaudio) | API natives et codecs | À porter |
| [blood-cursor](lots/03-capture.md#blood-cursor) | Capture et entrées | À porter |
| [blood-d3d11](lots/02-plateformes.md#blood-d3d11) | API natives et codecs | À porter |
| [blood-effects](lots/05-montage.md#blood-effects) | Composition, rendu et montage | À porter |
| [blood-encoder](lots/04-media.md#blood-encoder) | Média, transcription et export | À porter |
| [blood-export](lots/04-media.md#blood-export) | Média, transcription et export | [Graphe FFmpeg mono-piste](../blood-pkg/blood-export/) |
| [blood-ffmpeg](lots/02-plateformes.md#blood-ffmpeg) | API natives et codecs | [Construction des arguments de prise sous Linux](../blood-pkg/blood-ffmpeg/) |
| [blood-geometry](lots/01-fondations.md#blood-geometry) | Fondations | [Normalisation de rectangles](../blood-pkg/blood-geometry/) |
| [blood-history](lots/01-fondations.md#blood-history) | Fondations | [Pile bornée pour undo et redo](../blood-pkg/blood-history/) |
| [blood-hotkeys](lots/03-capture.md#blood-hotkeys) | Capture et entrées | À porter |
| [blood-icons](lots/06-interface.md#blood-icons) | Fenêtres et bibliothèque d’interface | À porter |
| [blood-input](lots/03-capture.md#blood-input) | Capture et entrées | À porter |
| [blood-liquid-glass](lots/06-interface.md#blood-liquid-glass) | Fenêtres et bibliothèque d’interface | [Styles Blood UI expérimentaux](../blood-pkg/blood-liquid-glass/) |
| [blood-media-foundation](lots/02-plateformes.md#blood-media-foundation) | API natives et codecs | À porter |
| [blood-microphone](lots/03-capture.md#blood-microphone) | Capture et entrées | À porter |
| [blood-motion](lots/01-fondations.md#blood-motion) | Fondations | [Progression cinématique et glide](../blood-pkg/blood-motion/) |
| [blood-muxer](lots/04-media.md#blood-muxer) | Média, transcription et export | À porter |
| [blood-permissions](lots/03-capture.md#blood-permissions) | Capture et entrées | À porter |
| [blood-pipewire](lots/02-plateformes.md#blood-pipewire) | API natives et codecs | À porter |
| [blood-portal](lots/02-plateformes.md#blood-portal) | API natives et codecs | À porter |
| [blood-recording](lots/03-capture.md#blood-recording) | Capture et entrées | [Capacité de file et dimensions macOS](../blood-pkg/blood-recording/) |
| [blood-renderer](lots/05-montage.md#blood-renderer) | Composition, rendu et montage | À porter |
| [blood-screen](lots/03-capture.md#blood-screen) | Capture et entrées | À porter |
| [blood-screencapturekit](lots/02-plateformes.md#blood-screencapturekit) | API natives et codecs | À porter |
| [blood-screenshot](lots/03-capture.md#blood-screenshot) | Capture et entrées | À porter |
| [blood-scroll-capture](lots/03-capture.md#blood-scroll-capture) | Capture et entrées | À porter |
| [blood-storage](lots/01-fondations.md#blood-storage) | Fondations | À porter |
| [blood-system-audio](lots/03-capture.md#blood-system-audio) | Capture et entrées | À porter |
| [blood-system-metrics](lots/01-fondations.md#blood-system-metrics) | Fondations | À porter |
| [blood-text](lots/05-montage.md#blood-text) | Composition, rendu et montage | À porter |
| [blood-time](lots/01-fondations.md#blood-time) | Fondations | À porter |
| [blood-timeline](lots/05-montage.md#blood-timeline) | Composition, rendu et montage | [Calcul temporel et géométrie des clips](../blood-pkg/blood-timeline/) |
| [blood-transcript](lots/04-media.md#blood-transcript) | Média, transcription et export | [Construction de segments depuis des légendes existantes](../blood-pkg/blood-transcript/) |
| [blood-transitions](lots/05-montage.md#blood-transitions) | Composition, rendu et montage | À porter |
| [blood-ui](lots/06-interface.md#blood-ui) | Fenêtres et bibliothèque d’interface | À porter |
| [blood-v4l2](lots/02-plateformes.md#blood-v4l2) | API natives et codecs | À porter |
| [blood-video](lots/04-media.md#blood-video) | Média, transcription et export | [Décodage RGBA court via FFmpeg](../blood-pkg/blood-video/) |
| [blood-videotoolbox](lots/02-plateformes.md#blood-videotoolbox) | API natives et codecs | [Sonde matérielle de décodage](../blood-pkg/blood-videotoolbox/) |
| [blood-wasapi](lots/02-plateformes.md#blood-wasapi) | API natives et codecs | À porter |
| [blood-web-capture](lots/03-capture.md#blood-web-capture) | Capture et entrées | À porter |
| [blood-webcam](lots/03-capture.md#blood-webcam) | Capture et entrées | [Placement de l’incrustation](../blood-pkg/blood-webcam/) |
| [blood-wgc](lots/02-plateformes.md#blood-wgc) | API natives et codecs | À porter |
| [blood-whisper](lots/04-media.md#blood-whisper) | Média, transcription et export | À porter |
| [blood-window](lots/06-interface.md#blood-window) | Fenêtres et bibliothèque d’interface | À porter |
| [blood-x11](lots/02-plateformes.md#blood-x11) | API natives et codecs | [Zone X11 via x11grab, PNG et MP4](../blood-pkg/blood-x11/) |
