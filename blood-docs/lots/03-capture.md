# Capture et entrées

[Plan](../README.md) · [Index des paquets](../PAQUETS.md) · [Contrat de livraison](../ARCHITECTURE.md#livraison)

Développer les services sans interface graphique. Les demandes de permission et les choix imposés par l’OS restent visibles même depuis le CLI.

[Protocole](../../packages/capture/src/protocol/) · [Session](../../packages/capture/src/session/) · [HUD Shotbase](../shotbase/capture.md) · [Recording](../shotbase/recording.md)

## blood-permissions

**À prévoir** — adaptateurs OS.

- [ ] Modéliser inconnu, accordé, refusé, restreint et indisponible par capacité.
- [ ] Séparer consultation passive et demande explicite, prévoir ouverture des réglages et révocation.
- [ ] Un appel de découverte ne déclenche aucune autorisation. Après refus, fournir une action de récupération adaptée.
- [ ] Livrer `blood-pkg/blood-permissions/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-screen

**À prévoir** — screencapturekit, wgc, portal, pipewire, x11.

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

**À prévoir** — avfoundation, media-foundation, pipewire ou v4l2.

[Point de départ](../../blood-pkg/blood-webcam/) — Placement de l’incrustation. Parité à établir.

- [ ] Conserver le calcul d’incrustation existant et séparer le flux physique du modèle de cadrage.
- [ ] Porter découverte, choix du format, preview, miroir, lecture des frames et écriture de piste caméra.
- [ ] Rouvrir une prise avec webcam indépendante et conserver sa position après plusieurs zooms et pauses.
- [ ] Livrer `blood-pkg/blood-webcam/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-microphone

**À prévoir** — coreaudio, wasapi, pipewire.

- [ ] Lister les entrées, choisir un micro et traiter les changements de format.
- [ ] Porter niveau en direct, gain, timestamps, silence et stockage de la piste séparée.
- [ ] Obtenir un signal audible synchronisé et libérer le micro après annulation ou perte de périphérique.
- [ ] Livrer `blood-pkg/blood-microphone/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-system-audio

**À prévoir** — screencapturekit, wasapi, pipewire.

- [ ] Définir source de sortie, exclusions, préécoute de niveau et arrêt de la préécoute.
- [ ] Capturer les paquets PCM en gérant silence, discontinuités et changement de périphérique.
- [ ] Exporter deux pistes indépendantes micro et système sans double comptage du son.
- [ ] Livrer `blood-pkg/blood-system-audio/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-cursor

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

**À prévoir** — adaptateurs OS.

- [ ] Décrire raccourcis globaux et locaux, conflits et layouts de clavier.
- [ ] Enregistrer, modifier et libérer les raccourcis. Émettre la même commande que le bouton correspondant.
- [ ] Un raccourci réassigné ne déclenche qu’une action et respecte les restrictions du bureau.
- [ ] Livrer `blood-pkg/blood-hotkeys/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-recording

**À prévoir** — time, screen, stockage et services de pistes.

[Point de départ](../../blood-pkg/blood-recording/) — Capacité de file et dimensions macOS. Parité à établir.

- [ ] Porter machine d’états, politique d’échec, départ commun, limite de file de 64 Mio et de 1 à 3 images.
- [ ] Relier pause, reprise en segments, perte de piste, annulation, arrêt, finalisation, manifeste et récupération.
- [ ] Sur les trois OS, rouvrir une prise réelle avec pause, pistes synchronisées, diagnostic, fichier complet et aucun processus orphelin.
- [ ] Livrer `blood-pkg/blood-recording/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).
