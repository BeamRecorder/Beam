# Avancement des paquets Blood

Le pourcentage indique la part des critères cochés dans les six lots. Un critère de parité multi-OS reste ouvert tant que les plateformes attendues ne sont pas validées. Un paquet peut donc contenir du code et afficher 0 %. Les tâches générales des lots sont exclues.

**43 critères entièrement validés sur 217 (19,8 %).** Ce ratio mesure les validations prévues dans les lots. Il ne permet pas d’estimer le temps restant. Le HUD de l’application et les 12 paquets complémentaires, dont le téléprompteur et le panneau X11, n’ont pas de ligne dédiée dans le calcul.

| Lot | Critères validés | Paquets prévus |
|---|---:|---:|
| Fondations | 20/32 | 8 |
| Plateformes | 0/52 | 13 |
| Capture | 13/53 | 12 |
| Média | 4/32 | 8 |
| Montage | 6/32 | 7 |
| Interface | 0/16 | 4 |

### Parcours vérifiés indépendamment des critères de livraison

| Parcours | Preuve Linux | Reste ouvert |
|---|---|---|
| [Raccourcis](CAPTURE.md#raccourcis-du-hud) | Préparation, annulation, pause, reprise et arrêt hors focus X11 | Wayland natif, Windows, macOS et réassignation à chaud |
| [Modes et sources](CAPTURE.md#commandes-locales-du-lanceur) | 8 commandes locales, sélection de fenêtre et confirmation de zone sous Xwayland | Claviers non américains, autres systèmes et répétitions |
| [Préférences clavier](CAPTURE.md#préférences-clavier) | 213 définitions Vue comparées, modification puis déclenchement dans le HUD sur X11 | Exécution de chaque action et raccourcis des autres systèmes |
| Préparation manuelle | [Dimensions, police, Entrée, Échap et retour au lanceur](INTERFACE.md#capture) | Comparaison des états de chaque appareil |
| [Choix des entrées](preview/beam-inputs.png) | Deux micros PipeWire distingués, identifiant envoyé dans `prepare`, sortie système par défaut | Validation sur les appareils physiques |
| [Niveaux et prise simultanée](CAPTURE.md#niveaux-audio-du-hud) | Préécoute, libération, écran et deux WAV séparés sous PipeWire isolé | Synchronisation audible et niveaux sur appareils physiques |
| [Calcul du vumètre](preview/microphone-spectrum.json) | Même cible que Web Audio sur 18 blocs, dont impulsion et décroissance | Cadence sur appareil réel et exécution Windows/macOS |
| Réglages | [Visibilité et démarrage](preview/README.md) sauvegardés puis relus en JSON | [Fusion CLI et HUD](CAPTURE.md#modifications-concurrentes-des-réglages) vérifiée sur Linux, autres systèmes à vérifier |
| Barre active | [Opacité et placement hors zone](CAPTURE.md#préparation-et-visibilité) sur X11 | Exclusion en plein écran et écrans multiples |
| Caméra | [Mire après pause et reprise](preview/beam-camera-fixture.png) | Caméra physique dans cette configuration |

Les lignes ci-dessus restent à reproduire sous Windows et macOS.

### Détail par paquet

| Paquet | Critères | Validé | Code |
|---|---:|---:|---|
| [blood-geometry](lots/01-fondations.md#blood-geometry) | 4/4 | 100 % | [Dossier](../blood-pkg/blood-geometry/) |
| [blood-time](lots/01-fondations.md#blood-time) | 4/4 | 100 % | [Dossier](../blood-pkg/blood-time/) |
| [blood-motion](lots/01-fondations.md#blood-motion) | 4/4 | 100 % | [Dossier](../blood-pkg/blood-motion/) |
| [blood-camera](lots/01-fondations.md#blood-camera) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-camera/) |
| [blood-color](lots/01-fondations.md#blood-color) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-color/) |
| [blood-history](lots/01-fondations.md#blood-history) | 4/4 | 100 % | [Dossier](../blood-pkg/blood-history/) |
| [blood-storage](lots/01-fondations.md#blood-storage) | 4/4 | 100 % | [Dossier](../blood-pkg/blood-storage/) |
| [blood-system-metrics](lots/01-fondations.md#blood-system-metrics) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-screencapturekit](lots/02-plateformes.md#blood-screencapturekit) | 0/4 | 0 % | [Dans blood-screen](../blood-pkg/os/blood-screen/) |
| [blood-videotoolbox](lots/02-plateformes.md#blood-videotoolbox) | 0/4 | 0 % | [Dossier](../blood-pkg/os/blood-videotoolbox/) |
| [blood-avfoundation](lots/02-plateformes.md#blood-avfoundation) | 0/4 | 0 % | [Dossier](../blood-pkg/os/blood-avfoundation/) |
| [blood-coreaudio](lots/02-plateformes.md#blood-coreaudio) | 0/4 | 0 % | [Dossier](../blood-pkg/os/blood-coreaudio/) |
| [blood-wgc](lots/02-plateformes.md#blood-wgc) | 0/4 | 0 % | [Dans blood-screen](../blood-pkg/os/blood-screen/) |
| [blood-d3d11](lots/02-plateformes.md#blood-d3d11) | 0/4 | 0 % | [Dans blood-screen](../blood-pkg/os/blood-screen/) |
| [blood-media-foundation](lots/02-plateformes.md#blood-media-foundation) | 0/4 | 0 % | [Dossier](../blood-pkg/os/blood-media-foundation/) |
| [blood-wasapi](lots/02-plateformes.md#blood-wasapi) | 0/4 | 0 % | [Dossier](../blood-pkg/os/blood-wasapi/) |
| [blood-portal](lots/02-plateformes.md#blood-portal) | 0/4 | 0 % | [Dans blood-screen](../blood-pkg/os/blood-screen/) |
| [blood-pipewire](lots/02-plateformes.md#blood-pipewire) | 0/4 | 0 % | [Dossier](../blood-pkg/os/blood-pipewire/) |
| [blood-x11](lots/02-plateformes.md#blood-x11) | 0/4 | 0 % | [Dossier](../blood-pkg/os/blood-x11/) |
| [blood-v4l2](lots/02-plateformes.md#blood-v4l2) | 0/4 | 0 % | [Dossier](../blood-pkg/os/blood-v4l2/) |
| [blood-ffmpeg](lots/02-plateformes.md#blood-ffmpeg) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-ffmpeg/) |
| [blood-permissions](lots/03-capture.md#blood-permissions) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-screen](lots/03-capture.md#blood-screen) | 0/4 | 0 % | [Dossier](../blood-pkg/os/blood-screen/) |
| [blood-screenshot](lots/03-capture.md#blood-screenshot) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-screenshot/) |
| [blood-scroll-capture](lots/03-capture.md#blood-scroll-capture) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-web-capture](lots/03-capture.md#blood-web-capture) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-webcam](lots/03-capture.md#blood-webcam) | 2/4 | 50 % | [Dossier](../blood-pkg/blood-webcam/) |
| [blood-microphone](lots/03-capture.md#blood-microphone) | 2/5 | 40 % | [Dossier](../blood-pkg/blood-microphone/) |
| [blood-system-audio](lots/03-capture.md#blood-system-audio) | 3/6 | 50 % | [Dossier](../blood-pkg/blood-system-audio/) |
| [blood-cursor](lots/03-capture.md#blood-cursor) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-cursor/) |
| [blood-input](lots/03-capture.md#blood-input) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-hotkeys](lots/03-capture.md#blood-hotkeys) | 2/4 | 50 % | [Dossier](../blood-pkg/blood-hotkeys/) |
| [blood-recording](lots/03-capture.md#blood-recording) | 4/6 | 67 % | [Dossier](../blood-pkg/blood-recording/) |
| [blood-video](lots/04-media.md#blood-video) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-video/) |
| [blood-audio](lots/04-media.md#blood-audio) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-audio/) |
| [blood-encoder](lots/04-media.md#blood-encoder) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-encoder/) |
| [blood-muxer](lots/04-media.md#blood-muxer) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-muxer/) |
| [blood-whisper](lots/04-media.md#blood-whisper) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-transcript](lots/04-media.md#blood-transcript) | 4/4 | 100 % | [Dossier](../blood-pkg/blood-transcript/) |
| [blood-captions](lots/04-media.md#blood-captions) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-export](lots/04-media.md#blood-export) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-export/) |
| [blood-composition](lots/05-montage.md#blood-composition) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-composition/) |
| [blood-timeline](lots/05-montage.md#blood-timeline) | 6/8 | 75 % | [Dossier](../blood-pkg/blood-timeline/) |
| [blood-transitions](lots/05-montage.md#blood-transitions) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-text](lots/05-montage.md#blood-text) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-annotations](lots/05-montage.md#blood-annotations) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-annotations/) |
| [blood-effects](lots/05-montage.md#blood-effects) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-renderer](lots/05-montage.md#blood-renderer) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-renderer/) |
| [blood-window](lots/06-interface.md#blood-window) | 0/4 | 0 % | Sans manifeste dédié |
| [blood-liquid-glass](lots/06-interface.md#blood-liquid-glass) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-liquid-glass/) |
| [blood-icons](lots/06-interface.md#blood-icons) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-icons/) |
| [blood-ui](lots/06-interface.md#blood-ui) | 0/4 | 0 % | [Dossier](../blood-pkg/blood-ui/) |

37 noms du plan ont un manifeste dédié sur 52.

## Paquets auxiliaires

Ces paquets ne disposent pas de grille autonome dans les six lots. Leur attribuer un pourcentage serait arbitraire.

- [blood-audio-input](../blood-pkg/blood-audio-input/)
- [blood-camera-input](../blood-pkg/blood-camera-input/)
- [blood-capture-clock](../blood-pkg/blood-capture-clock/)
- [blood-cursor-packs](../blood-pkg/blood-cursor-packs/)
- [blood-disk](../blood-pkg/os/blood-disk/)
- [blood-editor-settings](../blood-pkg/blood-editor-settings/)
- [blood-ffmpeg-devices](../blood-pkg/os/blood-ffmpeg-devices/)
- [blood-library](../blood-pkg/blood-library/)
- [blood-teleprompter](../blood-pkg/blood-teleprompter/)
- [blood-video-reader](../blood-pkg/os/blood-video-reader/)
- [blood-x11-hotkeys](../blood-pkg/os/blood-x11-hotkeys/)
- [blood-x11-panel](../blood-pkg/os/blood-x11-panel/)
