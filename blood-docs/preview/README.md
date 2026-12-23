# Captures du playground sous Linux

[Plan](../README.md) · [Compilation](../BUILD.md) · [Références Shotbase](../shotbase/README.md)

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
