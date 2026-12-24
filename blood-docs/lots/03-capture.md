# Capture et entrées

[Plan](../README.md) · [Index des paquets](../PAQUETS.md) · [Contrat de livraison](../ARCHITECTURE.md#livraison)

Développer les services sans interface graphique. Les demandes de permission et les choix imposés par l’OS restent visibles même depuis le CLI.

[Protocole](../../packages/capture/src/protocol/) · [Session](../../packages/capture/src/session/) · [HUD Beam](../INTERFACE.md#capture) · [Enregistrement](../CAPTURE.md)

## blood-permissions

**À prévoir** — adaptateurs OS.

- [ ] Modéliser inconnu, accordé, refusé, restreint et indisponible par capacité.
- [ ] Séparer consultation passive et demande explicite, prévoir ouverture des réglages et révocation.
- [ ] Un appel de découverte ne déclenche aucune autorisation. Après refus, fournir une action de récupération adaptée.
- [ ] Livrer `blood-pkg/blood-permissions/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-screen

**En cours** — [Catalogue et lecture](../../blood-pkg/os/blood-screen/) avec XCB, portail PipeWire, WGC et ScreenCaptureKit.

- [ ] Unifier identifiants, écran, fenêtre, région, aperçus et coordonnées entre les backends.
- [ ] Porter filtres d’exclusion, changement de résolution, curseur et détection de disparition.
- [ ] Retourner les limites de la source sélectionnée et livrer une suite d’images horodatées sur chaque OS.
- [ ] Livrer `blood-pkg/blood-screen/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-screenshot

**À prévoir** — screen, geometry, color.

- [ ] Conserver taille réelle, transparence, profil et choix du curseur.
- [ ] Produire capture d’écran, fenêtre, zone, copie, sauvegarde et aperçu Quick Snip.
- [ ] Rouvrir le PNG et coller le résultat sur un écran de DPI différent avec dimensions correctes.
- [ ] Livrer `blood-pkg/blood-screenshot/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-scroll-capture

**À prévoir** — screenshot.

- [ ] Définir zone, cadence, détection des zones fixes et budget mémoire.
- [ ] Assembler les chevauchements, traiter les contenus répétitifs, interrompre ou terminer manuellement.
- [ ] Capturer une page longue, conserver les en-têtes une seule fois et signaler les raccords incertains.
- [ ] Livrer `blood-pkg/blood-scroll-capture/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-web-capture

**À prévoir** — adaptateur de rendu à décider.

- [ ] Distinguer page complète, viewport, adresse, thème et largeur. Étudier une solution compatible avec l’absence de Chromium et de WebView.
- [ ] Documenter la couverture HTML, CSS, JS, polices et pages dynamiques. Définir les restrictions réseau et de fichiers locaux.
- [ ] Livrer une page contrôlée aux trois largeurs puis consigner les sites incompatibles. Garder la tâche ouverte si le moteur requis manque.
- [ ] Livrer `blood-pkg/blood-web-capture/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-webcam

**En cours** — Adaptateurs AVFoundation, Media Foundation et V4L2.

[Flux et incrustation](../../blood-pkg/blood-webcam/) · [Sélection du pilote](../../blood-pkg/blood-camera-input/) · [État par système](../CAPTURE.md)

- [x] Conserver le calcul d’incrustation existant et séparer le flux physique du modèle de cadrage.
- [ ] Porter découverte, choix du format, preview, miroir, lecture des frames et écriture de piste caméra.
- [ ] Rouvrir une prise avec webcam indépendante et conserver sa position après plusieurs zooms et pauses.
- [x] Livrer `blood-pkg/blood-webcam/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-microphone

**En cours** — [Entrée native](../../blood-pkg/blood-audio-input/) avec PipeWire, WASAPI et CoreAudio.

- [x] Lister les entrées, sélectionner un micro virtuel PipeWire par identifiant et lire les niveaux.
- [ ] Traiter les changements de format et vérifier la sélection sur les trois OS.
- [ ] Porter niveau en direct, gain, timestamps, silence et stockage de la piste séparée.
- [ ] Obtenir un signal audible synchronisé et libérer le micro après annulation ou perte de périphérique.
- [x] Livrer `blood-pkg/blood-microphone/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-system-audio

**En cours** — [Sortie par défaut](../../blood-pkg/blood-system-audio/) avec PipeWire, WASAPI et ScreenCaptureKit.

- [x] Utiliser la sortie par défaut, démarrer et arrêter la préécoute via Electron sur Linux isolé.
- [ ] Traiter les exclusions et vérifier la préécoute sur Windows et macOS.
- [ ] Capturer les paquets PCM en gérant silence, discontinuités et changement de périphérique.
- [x] Exporter deux pistes indépendantes micro et système dans un MP4 sur [Linux isolé](../CAPTURE.md#sessions-et-audio).
- [ ] Vérifier la séparation et la synchronisation sur les périphériques physiques des trois OS.
- [x] Livrer `blood-pkg/blood-system-audio/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-cursor

[API et limites](../../blood-pkg/blood-cursor/README.md) · Le HUD X11 permet de choisir une piste séparée. La lecture et les exports utilisent la même interpolation. Les cases ci-dessous portent sur la parité complète.

**À prévoir** — geometry, time.

- [ ] Recenser position, forme, hotspot, DPI, visibilité, clics et provenance du pointeur.
- [ ] Fusionner les sources par plateforme, filtrer les doublons et sérialiser la piste indépendante.
- [ ] Rejouer les changements de forme sur plusieurs écrans sans double curseur dans la vidéo.
- [ ] Livrer `blood-pkg/blood-cursor/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-input

**À prévoir** — time, adaptateurs OS.

- [ ] Définir la sélection des événements et l’autorisation requise. Conserver la frappe facultative désactivée par défaut.
- [ ] Porter clics, raccourcis et périodes de frappe sans enregistrer le contenu saisi. Borner les files et nettoyer les hooks.
- [ ] Vérifier sur une prise consentie les événements autorisés, leur horloge et l’absence de contenu sensible dans les diagnostics.
- [ ] Livrer `blood-pkg/blood-input/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-hotkeys

[Accords et limites](../../blood-pkg/blood-hotkeys/README.md) · [Preuves](../CAPTURE.md#raccourcis-du-hud)

- [x] Décrire raccourcis globaux et locaux, conflits et layouts de clavier.
- [ ] Enregistrer, modifier et libérer les raccourcis. Émettre la même commande que le bouton correspondant.
- [ ] Un raccourci réassigné ne déclenche qu’une action et respecte les restrictions du bureau.
- [x] Livrer `blood-pkg/blood-hotkeys/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-recording

**En cours** — [Sessions](../../engine/blood-host/sessions/) et [horloge commune](../../blood-pkg/blood-capture-clock/).

[Implémentation](../../blood-pkg/blood-recording/) · [Preuves et limites](../CAPTURE.md)

- [ ] Porter machine d’états, politique d’échec, départ commun, limite de file de 64 Mio et de 1 à 3 images.
- [x] Relier pause, reprise en segments, annulation, arrêt et finalisation du manifeste sur Linux isolé.
- [x] Refuser la préparation ou poursuivre avec avertissements si une piste facultative est absente, selon la politique demandée.
- [x] Vérifier la perte de piste pendant une prise et restaurer le dernier segment exploitable après interruption.
- [ ] Sur les trois OS, rouvrir une prise réelle avec pause, pistes synchronisées, diagnostic, fichier complet et aucun processus orphelin.
- [x] Livrer `blood-pkg/blood-recording/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).
