# API natives et codecs

[Plan](../README.md) · [Index des paquets](../PAQUETS.md) · [Contrat de livraison](../ARCHITECTURE.md#livraison)

Isoler les bibliothèques système derrière des contrats Blood. Chaque ligne de sortie exige une preuve sur l’OS cible. Le paquet FFmpeg partagé reste indépendant des API de bureau.

[Capture macOS](../../packages/capture/src/screen/mac/) · [Capture Windows](../../packages/capture/src/screen/win/) · [Capture Linux](../../packages/capture/src/screen/linux/) · [Audio système](../../packages/capture/src/system_audio/)

## blood-screencapturekit

**À prévoir** — macOS.

- [ ] Encapsuler SCShareableContent, filtres, autorisation, fenêtres exclues et géométrie Retina.
- [ ] Relier SCStream, SCScreenshotManager et SCRecordingOutput aux callbacks, départ, arrêt et erreurs. Respecter le chemin H.264 MP4 de Beam sous macOS 15+.
- [ ] Obtenir une image puis une prise MP4 avec curseur séparé, fenêtre masquée et arrêt propre de la source.
- [ ] Livrer `blood-pkg/os/blood-screencapturekit/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-videotoolbox

**À prévoir** — macOS, CoreMedia et CoreVideo.

[Point de départ](../../blood-pkg/os/blood-videotoolbox/) — Sonde matérielle de décodage. Parité à établir.

- [ ] Distinguer support de décodage, disponibilité de l’encodeur, formats et matériel effectivement sélectionné.
- [ ] Créer et libérer VTCompressionSession et VTDecompressionSession, gérer buffers, paramètres, PTS, erreurs, callbacks et vidage.
- [ ] Encoder puis décoder un flux H.264 et documenter HEVC disponible, indisponible et mode logiciel. La sonde actuelle ne clôt pas ce paquet.
- [ ] Livrer `blood-pkg/os/blood-videotoolbox/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-avfoundation

**À prévoir** — macOS.

- [ ] Énumérer caméras, microphones, permissions, formats, fréquences et identifiants persistants.
- [ ] Ouvrir AVCaptureSession, configurer sorties audio et vidéo, synchronisation et interruption à chaud.
- [ ] Afficher puis enregistrer une caméra réelle, changer de périphérique et fermer sans laisser la LED allumée.
- [ ] Livrer `blood-pkg/os/blood-avfoundation/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-coreaudio

**À prévoir** — macOS.

- [ ] Exposer périphériques, format et horloge par défaut ainsi que leurs notifications.
- [ ] Relier flux audio, conversion et changement de fréquence à un tampon borné. Distinguer capture d’entrée et son système.
- [ ] Conserver les timestamps lors d’un changement de périphérique et restituer une erreur explicite en cas de perte.
- [ ] Livrer `blood-pkg/os/blood-coreaudio/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-wgc

**À prévoir** — Windows, WinRT.

- [ ] Gérer appartements, identifiants HWND et HMONITOR, autorisations et sélection de GraphicsCaptureItem.
- [ ] Ouvrir session et frame pool, gérer curseur, redimensionnement, écrans multiples et événement Closed.
- [ ] Capturer fenêtre et écran avec changement de taille et fermer handles et abonnements en fin de session.
- [ ] Livrer `blood-pkg/os/blood-wgc/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-d3d11

**À prévoir** — Windows, DXGI.

- [ ] Créer périphérique, contexte, textures et partage des surfaces sans fuite COM.
- [ ] Porter copie détenue, crop, mise à l’échelle GPU, synchronisation et lecture CPU lorsque nécessaire.
- [ ] Suivre possession des textures jusqu’à l’encodeur et récupérer une perte du périphérique sans blocage.
- [ ] Livrer `blood-pkg/os/blood-d3d11/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-media-foundation

**À prévoir** — Windows, WinRT et D3D11.

- [ ] Exposer sources caméra, formats et transformations Media Foundation. Documenter séparément MediaStreamSource et MediaTranscoder utilisés par Beam.
- [ ] Porter négociation, échantillons, cadence, délais et finalisation. Limiter le second essai logiciel aux rejets de codec avant le premier échantillon.
- [ ] Enregistrer H.264 avec et sans accélération lorsque disponible, conserver les PTS et fermer après échec de démarrage.
- [ ] Livrer `blood-pkg/os/blood-media-foundation/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-wasapi

**À prévoir** — Windows.

- [ ] Lister endpoints, périphérique par défaut, entrées et capacités de loopback.
- [ ] Capturer PCM, drapeaux de silence, discontinuités, horloge et invalidation d’endpoint.
- [ ] Capturer simultanément micro et son de sortie et documenter le changement d’endpoint.
- [ ] Livrer `blood-pkg/os/blood-wasapi/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-portal

**À prévoir** — Linux, D-Bus.

- [ ] Encapsuler ScreenCast, demande de session, choix des sources, parent et annulation.
- [ ] Relier Start, descripteur PipeWire, curseur, jetons de restauration et fermeture des requêtes.
- [ ] L’utilisateur peut refuser ou interrompre la sélection sans ressource persistante ni faux succès.
- [ ] Livrer `blood-pkg/os/blood-portal/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-pipewire

**À prévoir** — Linux.

- [ ] Énumérer nœuds audio et vidéo, droits et formats SPA. Accepter le descripteur remis par le portail.
- [ ] Négocier buffers, mémoire et DMA-BUF, stride, curseur, PTS, files et restitution des buffers.
- [ ] Obtenir des frames et du PCM réels puis gérer retrait d’une source et arrêt du graphe.
- [ ] Livrer `blood-pkg/os/blood-pipewire/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-x11

**À prévoir** — Linux, XCB.

- [ ] Découvrir fenêtres et sorties, propriétés, géométrie et visibilité.
- [ ] Porter capture directe, région, curseur XFixes et suivi des modifications de fenêtre.
- [ ] Enregistrer sous X11 avec fenêtre recouverte, déplacement, redimensionnement et reprise.
- [ ] Livrer `blood-pkg/os/blood-x11/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-v4l2

**À prévoir** — Linux.

- [ ] Énumérer les caméras locales lorsque la politique du système permet cet accès.
- [ ] Négocier format et cadence, mapper puis restituer les buffers, traiter les débranchements.
- [ ] Rendre une prévisualisation, fermer et réouvrir une caméra sans conserver de descripteur.
- [ ] Livrer `blood-pkg/os/blood-v4l2/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-ffmpeg

**À prévoir** — FFmpeg et libav.

[Point de départ](../../blood-pkg/blood-ffmpeg/) — Construction des arguments de prise sous Linux. Parité à établir.

- [ ] Documenter versions, bibliothèques requises, licences, codecs, filtres et formats. Reprendre la sélection observée dans le backend Linux.
- [ ] Porter découverte et sondes réelles, bindings libav, chemin Matroska horodaté, VFR, fichier partiel, arrêt et collecte bornée de stderr.
- [ ] Produire un MP4 relisible après des intervalles irréguliers. Publier atomiquement, conserver le diagnostic d’échec et ne pas écraser un fichier existant.
- [ ] Livrer `blood-pkg/blood-ffmpeg/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).
