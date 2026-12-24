# Captures du playground sous Linux

[Plan](../README.md) · [Compilation](../BUILD.md) · [Objectif de parité](../INTERFACE.md)

## Beam Vue et Blood sous Linux

Captures des deux applications en environnement isolé. Les projets de démonstration et les données des appareils diffèrent selon le processus. Ces images servent à comparer les états. Les écarts de rendu et de comportement restent ouverts.

| État | Beam Vue | Blood |
|---|---|---|
| Recorder | ![Vue](vue/vue-Recorder.png) | ![Blood](beam-recorder.png) |
| Téléprompteur vide | [Vue](vue/vue-teleprompter.png) | [Blood](beam-teleprompter.png) |
| Script | [Vue](vue/vue-script.png) | [Blood](beam-script.png) · [Vitesse](beam-script-speed.png) · [Lecture](beam-script-play.png) |
| Screenshot | [Vue](vue/vue-Screenshot.png) | [Blood](beam-screenshot.png) · [Raccourci personnalisé](hud-mode-custom.png) · [Désactivé](hud-mode-empty.png) |
| Instant | [Vue](vue/vue-Instant.png) | [Blood](beam-instant.png) |
| Réglages d’enregistrement | [Vue](vue/vue-prefs-Recording.png) | [Blood](beam-recording-settings.png) |
| Réglages après défilement | [Vue](vue/vue-recording-lower.png) | [Blood](beam-recording-lower.png) |
| Préparation manuelle | [Vue](vue/vue-preparation.png) | [Blood](beam-preparation.png) |
| Projets | [Vue](vue/vue-projects.png) | [Blood](beam-projects.png) |
| Éditeur | [Vue](vue/vue-editor.png) | [Motion](studio-motion.png) · [Pistes](studio-tracks.png) |
| Clip | [Vue](vue/vue-editor-Clip.png) | [Blood](studio-clip.png) |
| Curseur | [Vue](vue/vue-editor-Cursor.png) | [Blood](studio-cursor.png) |
| Zoom | [Vue](vue/vue-editor-Zoom.png) | [Blood](studio-zoom.png) |

[Niveaux sur PipeWire silencieux](beam-audio-levels.png) · [Niveaux JSON simulés](beam-audio-levels-demo.png) · [Enregistrement simultané](beam-audio-recording.png)

[Caméras](beam-camera-menu.png) · [Micro issu de la zone](beam-area-input.png) · [Microphones](beam-microphones.png) · [Son système](beam-system-audio.png) · [Préparation avec micro et sortie système](beam-inputs.png)

[Barre au survol](beam-hover.png) · [Menu de visibilité](beam-visibility.png) · [Choix du démarrage](beam-start.png) · [Bulle caméra avec mire synthétique](beam-camera-fixture.png). Voir les [preuves de capture et limites X11](../CAPTURE.md#préparation-et-visibilité).

Autres états Blood disponibles en [enregistrement](beam-recording.png), [pause](beam-paused.png), [confirmation de redémarrage](beam-restart.png) et [Static](studio-static.png).

Les captures et vidéos ci-dessous documentent les prototypes précédents.

## Capture native du 24 décembre 2026

![Blood UI affichant le proxy GStreamer de BeamDemo](native-linux.png)

Le CLI Blood a capturé la fenêtre du bureau virtuel via XCB. Le média affiché est [BeamDemo.webm](../../docs/assets/BeamDemo.webm). Le chemin de décodage utilise GStreamer, puis la mémoire CPU et Blood UI. [Détails et limites](../CAPTURE.md).

## Archive du prototype initial

Le 23 décembre 2026, le playground Blood 0.0.20 a été lancé dans un serveur Xwayland distinct, hébergé par Mutter sur un moniteur virtuel de 1280 × 720. Le CLI a capturé la zone de 940 × 680 occupée par la fenêtre. Aucune image Shotbase ne sert de texture à l’application.

## Motion

![Aperçu de la vidéo de démonstration du dépôt dans Motion](video.png)

La vidéo au centre est [BeamDemo.webm](../../docs/assets/BeamDemo.webm). Le décor extérieur, les boutons, l’inspecteur et la timeline sont dessinés par Blood UI. Le fichier contient une ancienne démonstration de Beam, utilisée uniquement comme média. La première version du lecteur charge 60 textures de 640 × 360 sans piste audio.

![Lecture du média dans le playground](playing.png)

## Scène de démonstration

![Motion avec une scène générée en Blood](motion.png)

[Voir la prise vidéo de la fenêtre](motion.mp4). Le titre et le curseur sont animés par le moteur. La règle permet de chercher dans la scène. Les pistes de démonstration sont distinctes du montage par transactions du CLI.

## Static

![Écran Static après sélection du deuxième dégradé et réglage des marges et des coins](static.png)

Le passage à Static suspend la lecture. Le fond, la marge et les coins passent par le routeur JSON. Ce sont des réglages de session sans sauvegarde dans un projet.

## Capture

![Sélecteur du playground](toolbar.png)

Le sélecteur modifie l’état de la scène. La capture réelle est accessible depuis le CLI avec une autorisation X11 explicite. Le fond de la barre utilise une surface claire sous Linux, où le verre natif apparaissait noir.

## Parcours sans fenêtre d’édition

- [x] Produire un PNG depuis une zone du moniteur isolé en utilisant la commande JSON `x11-screenshot`.
- [x] Enregistrer cette zone pendant trois secondes via `x11-record` et relire le H.264 avec ffprobe.
- [x] Réouvrir la prise sans DISPLAY ni WAYLAND_DISPLAY, garder les 2,5 premières secondes et appliquer une vitesse de 1,25× avec [recut.jsonl](../../apps/blood-cli/examples/recut.jsonl). Export obtenu en 940 × 680, 60 images, deux secondes, sans son.
- [x] Exécuter [export.jsonl](../../apps/blood-cli/examples/export.jsonl) sur le WebM du dépôt. Export obtenu en 1920 × 1080, 105 images H.264 et une piste AAC, durée de 3,5 secondes.
- [ ] Reprendre le parcours avec le portail Wayland et PipeWire, puis les hôtes natifs macOS et Windows. Inclure les permissions, l’audio et la gestion du cycle de vie.

## HUD Blood, 24 décembre 2026

[Vidéo de la barre](beam-toolbar.mp4) · [Parcours complet](beam-hud.mp4) · [Éditeur Motion](studio-motion.png) · [Références Cap](../cap/README.md)

Les deux vidéos montrent les fenêtres natives pilotées à la souris sur un bureau virtuel. Le fond uni sert à visualiser les zones transparentes. La prise de démonstration utilise un compte à rebours désactivé et aucune entrée physique.

Captures des fenêtres RGBA sur un bureau XWayland isolé avec composition X11. [Lancement et limites](../CAPTURE.md#hud-flottant).

![Barre de capture flottante](hud-capture.png)

![Capture PNG sans délai](hud-photo.png)

![Sélection d’une zone en mode photo](hud-photo-area.png)

![Infobulle de sélection](hud-tooltip.png)

![Sélection d’un écran](hud-display.png)

![Sélection parmi quatre fenêtres X11 de démonstration](hud-windows.png)

![Réglages de prise](hud-settings.png)

![Sept packs de curseurs intégrés](hud-cursors.png)

![Cadrage après une sélection à la souris](hud-area.png)

![Tailles proposées dans le cadre](hud-presets.png)

![Commandes pendant une prise](hud-recording.png)

![Barre avec les entrées activées](hud-ready.png)

![Prise en pause](hud-paused.png)

![Fenêtre de retour caméra avec mire](hud-webcam.png)

Les images avec les trois entrées actives et la bulle utilisent un moteur simulé et une mire BGRA. La pause et le cadrage proviennent du moteur Blood. Aucune image de la webcam physique ou du bureau personnel ne figure dans ces captures.

## Pistes liées

Après ouverture de `docs/assets/BeamDemo.webm`, sélection du son, réglage du volume à 105 % et verrouillage de V1. A1 est aussi verrouillée et les poignées de rognage disparaissent.

![Pistes vidéo et audio liées et verrouillées](locked-tracks.png)

## Studio et barre de capture

[Barre en gros plan, 20 s](beam-toolbar.mp4) · [Capture, pause et reprise, 34 s](beam-hud.mp4)

Les fenêtres Blood sont enregistrées sous X11 isolé et composées sur fond uni. Les gestes sont scriptés. Le projet de démonstration utilise deux fois la même source pour illustrer la superposition.

![Deux pistes vidéo, forme d’onde et inspecteur](studio-tracks.png)

[Motion](studio-motion.png) · [Curseur](studio-cursor.png) · [Clip](studio-clip.png) · [Static](studio-static.png)
