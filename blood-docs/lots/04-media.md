# Média, transcription et export

[Plan](../README.md) · [Index des paquets](../PAQUETS.md) · [Contrat de livraison](../ARCHITECTURE.md#livraison)

Déclarer séparément les codecs réellement disponibles, le chemin matériel choisi et la solution logicielle. Préserver les pistes originales.

[Runtime](../../packages/runtime/src/) · [Encodage](../../packages/encoder/src/) · [Transcription existante](../../apps/desktop/src/components/editor/captions/caption-transcript.ts) · [Éditeur Beam](../INTERFACE.md#motion)

## blood-video

**À prévoir** — time, adaptateurs codecs.

- [ ] Ouvrir flux, lire métadonnées, rotation, PTS, index des images clés et format de couleur.
- [ ] Décoder, chercher avant ou après, annuler les requêtes obsolètes et borner le cache de frames.
- [ ] Atteindre la même image après lecture continue ou accès direct, y compris en VFR et après coupe.
- [ ] Livrer `blood-pkg/blood-video/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-audio

**À prévoir** — time, codecs.

- [ ] Décoder, rééchantillonner, calculer les formes d’onde et représenter canaux, niveaux et silences.
- [ ] Porter gain, mute, fondus, changements de vitesse, mixage, normalisation et limiteur.
- [ ] Aligner micro, système, musique et voix sur des portions coupées et retrouver les mêmes niveaux au rendu.
- [ ] Livrer `blood-pkg/blood-audio/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-encoder

**À prévoir** — videotoolbox, media-foundation, ffmpeg.

- [ ] Définir profils, résolution, débit, FPS, intervalle clé et couleurs demandés.
- [ ] Ouvrir l’encodeur, négocier le matériel, alimenter les frames, vider la file et libérer les ressources sur annulation.
- [ ] Consigner codec, backend, débit et durée d’un export réel sur chaque OS, y compris un refus de format.
- [ ] Livrer `blood-pkg/blood-encoder/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-muxer

**À prévoir** — ffmpeg, time.

- [ ] Définir matrice conteneur, codec et pistes pour MP4, MOV et WebM.
- [ ] Entrelacer les échantillons, convertir PTS et DTS, fermer les index et traiter la fin anticipée.
- [ ] Ouvrir le fichier dans un lecteur indépendant, chercher en fin de vidéo et retrouver l’audio aligné.
- [ ] Livrer `blood-pkg/blood-muxer/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-whisper

**À prévoir** — moteur local de reconnaissance à sélectionner.

- [ ] Définir formats audio, langues, modèles, licences, téléchargement explicite et usage hors ligne.
- [ ] Charger puis libérer le modèle, segmenter l’audio, produire mots horodatés, progression et annulation.
- [ ] Produire des mots depuis une piste non sous-titrée et rendre l’absence du modèle compréhensible.
- [ ] Livrer `blood-pkg/blood-whisper/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-transcript

**À prévoir** — aucune.

[Point de départ](../../blood-pkg/blood-transcript/) — Construction de segments depuis des légendes existantes.

- [x] Porter le schéma beam-transcript v1, les intervalles absolus, les identifiants et les mots reconnus.
- [x] Respecter texte personnalisé même vide, clipping, ordre stable, clips désactivés et texte modifié sans faux alignement.
- [x] Retrouver texte, mots et bornes temporelles par rapport au même montage Beam après découpage.
- [x] Livrer `blood-pkg/blood-transcript/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison). [Preuve datée](../PARITE.md#blood-transcript).

## blood-captions

**À prévoir** — transcript, time, texte.

- [ ] Créer pistes, regroupement, édition de mots, styles, position et surbrillance temporelle.
- [ ] Relier le modèle à la timeline, au rendu, à la correction manuelle et à l’export SRT ou VTT.
- [ ] Une correction apparaît dans l’éditeur, le texte exporté et la vidéo finale à la même plage temporelle.
- [ ] Livrer `blood-pkg/blood-captions/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).

## blood-export

**À prévoir** — renderer, audio, encoder, muxer, storage.

- [ ] Figer document, révision, médias, polices et options de rendu. Définir les sorties image et vidéo.
- [ ] Piloter rendu hors ligne, mixage, encodage, progression, annulation et publication sans fenêtre.
- [ ] Rejouer le même projet via UI et CLI et comparer dimensions, nombre de frames, durée, son et transparence selon format.
- [ ] Livrer `blood-pkg/blood-export/` avec API, exemple autonome, limites et preuves selon le [contrat commun](../ARCHITECTURE.md#livraison).
