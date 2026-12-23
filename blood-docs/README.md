# Beam Native · Plan de migration Blood

**But** — Porter toutes les fonctions de Beam en Blood sur macOS, Windows et Linux. Toute action doit être disponible par commande JSON. L’interface native est une création indépendante fondée exclusivement sur les observations de Shotbase.

[52 bibliothèques](PAQUETS.md) · [Moteur et applications](HOTES.md) · [Architecture](ARCHITECTURE.md) · [Protocole JSON](PROTOCOLE.md) · [Interface](INTERFACE.md) · [162 références Shotbase](shotbase/README.md) · [Galerie locale](shotbase/index.html)

[![Motion, vue complète de référence](shotbase/web/016.webp)](shotbase/motion.md)

*Référence Shotbase pour Motion. Cette image illustre la cible, pas l’état du prototype.*

## Point de départ

Le [prototype Blood 0.0.20](BUILD.md) exécute deux parcours sous Linux. Le CLI ouvre un média, monte une piste et exporte en H.264 avec FFmpeg. Il capture aussi une région X11 en PNG ou MP4. Le playground présente le HUD, Static et Motion. Consulter les [captures du prototype](preview/README.md) et les [huit audits](audits/README.md). La parité du produit et les exécutions macOS et Windows restent ouvertes.

Le workspace est à la racine. Les bibliothèques résident dans `blood-pkg/`, le moteur dans `engine/blood/`, les hôtes dans `apps/blood-*/`. Les fiches décrivent la suite du portage.

## Comment avancer

1. Choisir la première étape ouverte dont les dépendances sont disponibles. Commencer par P00, puis P01.
2. Ouvrir les fiches liées. Cocher une tâche quand son résultat existe. Joindre une preuve datée ou un lien vers le livrable à la dernière case de chaque paquet.
3. Renseigner les colonnes de la [matrice de livraison](PARITE.md) séparément. Une possibilité indisponible sur un OS doit être expliquée et traitée explicitement.
4. Cocher la phase quand les paquets nécessaires, les appels JSON et le parcours utilisateur associé sont livrés. Les cases de phase suivent les résultats transversaux. Les cases techniques restent dans leur fiche.
5. Conserver toute fonction manquante dans le registre des écarts. La phase P16 reste ouverte tant qu’un usage existant dépend du produit historique.

## Phases à cocher

- [ ] **P00 · Inventaire.** Compléter le [registre de parité](PARITE.md) pour chaque opération existante, y compris les fonctions secondaires et les données de projets.
- [ ] **P01 · Structure et commandes.** Migrer le [workspace](ARCHITECTURE.md), installer les [fondations](lots/01-fondations.md) et rejouer les deux [protocoles v1](PROTOCOLE.md) sans fenêtre.
- [ ] **P02 · Accès natifs.** Obtenir une liste réelle de sources, périphériques et permissions via les [adaptateurs système](lots/02-plateformes.md) sur les trois OS.
- [ ] **P03 · Capture fixe.** Depuis le CLI, sélectionner écran, fenêtre ou zone et ouvrir le PNG produit. Couvrir ensuite [défilement, OCR et Web](lots/03-capture.md).
- [ ] **P04 · Enregistrement.** Obtenir une vidéo H.264 MP4 lisible, avec pause, reprise, arrêt et restauration après incident. Voir [capture](lots/03-capture.md) et [codecs](lots/02-plateformes.md).
- [ ] **P05 · Pistes.** Synchroniser webcam, micro, son système, curseur et entrées dans le même projet. Documenter les sources perdues ou refusées.
- [ ] **P06 · Lecture native.** Décoder un vrai projet et produire les mêmes frames dans la preview et le rendu hors écran. Voir [média](lots/04-media.md) et [rendu](lots/05-montage.md).
- [ ] **P07 · Interface.** Valider le [playground](HOTES.md#apps-blood-playground), les [composants](lots/06-interface.md) et les proportions de référence sur trois bureaux.
- [ ] **P08 · Capture depuis le HUD.** Déclencher les opérations P03 à P05 depuis les [surfaces Shotbase](INTERFACE.md#capture) et les raccourcis.
- [ ] **P09 · Static.** Capturer, annoter, masquer, enregistrer, rouvrir et exporter une image depuis [Static](INTERFACE.md#static).
- [ ] **P10 · Timeline.** Faire un montage multipiste réel avec sélection, trim, split, collage, historique et scrubbing depuis la [timeline](INTERFACE.md#timeline).
- [ ] **P11 · Motion.** Composer des clips, du texte, des effets et du son. Passer de Static à [Motion](INTERFACE.md#motion) sans perdre les calques.
- [ ] **P12 · Caméra.** Retrouver les zooms automatiques et manuels, les trajectoires du curseur, les raccords et l’orbite de Beam sur des projets de référence.
- [ ] **P13 · Voix.** Transcrire un enregistrement local, corriger les mots, synchroniser les légendes puis publier texte et sous-titres.
- [ ] **P14 · Export.** Produire les formats pris en charge via [la même chaîne](lots/04-media.md) en UI et sans fenêtre, avec progression, annulation et reprise sur erreur.
- [ ] **P15 · Automatisation.** Rejouer un parcours complet via le [CLI et MCP](HOTES.md), avec droits explicites et contrôle d’une session existante.
- [ ] **P16 · Distribution.** Valider les [livrables par OS](PARITE.md), les migrations et les bibliothèques indépendantes. Retirer les anciens composants après parité documentée.

## Suivre l’avancement

Les cases Markdown sont la source de vérité. Depuis la racine du dépôt, cette commande donne le nombre de tâches closes par fichier et le total. Ce total compte aussi les jalons transversaux et ne mesure pas un pourcentage du code porté.

```sh
awk '
  /^- \[.\] / {
    total[FILENAME]++
    n++
    if ($2 ~ /^\[[xX]\]$/) { done[FILENAME]++; closed++ }
  }
  END {
    for (f in total) printf "%3d / %3d  %s\n", done[f], total[f], f
    printf "%3d / %3d  Total\n", closed, n
  }
' blood-docs/*.md blood-docs/lots/*.md
```

## Huit audits Astra Medium
[Résultats relus et inventaire des 580 entrées](audits/README.md)

Répartition réalisée pour P00. Chaque rapport cite les sources lues, les responsabilités, les écarts et les critères de sortie. Rattacher les constats aux fiches concernées avant de fermer l’audit. Un rapport seul ne valide pas un portage.

- [x] **01 · macOS** — Retracer ScreenCaptureKit, les chemins caméra et audio, le rôle exact de VideoToolbox et les versions minimales.
- [x] **02 · Windows** — Cartographier WGC, D3D11, WinRT, Media Foundation, WASAPI et les seuils de dégradation.
- [x] **03 · Linux** — Distinguer portail, PipeWire, X11, accélérateurs, accès aux entrées et dépendances de distribution.
- [x] **04 · Périphériques** — Recenser formats, choix de caméra et micro, préécoute, perte de source, arrêts et dérive entre pistes.
- [x] **05 · Commandes** — Inventorier JSONL, transactions, gestes, raccourcis, IPC et compatibilité des projets et proposer les schémas manquants.
- [x] **06 · Média** — Tracer les étapes de décodage, rendu GPU, lecture, capture hors écran, encodage, muxage et publication.
- [x] **07 · Shotbase** — Annoter les parcours Static, Motion, HUD, timeline, bibliothèque et réglages depuis la galerie, indépendamment de l’UI Beam.
- [x] **08 · Blood** — Vérifier SDK, outils, Motion, UI, FFI, licences et compilation autonome par OS avec la version épinglée.

## Règles d’exécution

Le plan porte sur le produit desktop, ses hôtes et ses bibliothèques. Le site et les vidéos promotionnelles restent hors de ce périmètre. Aucun nouveau test unitaire ni lancement de suite n’est prévu à la demande de l’utilisateur. Les validations de livraison reposent sur la compilation ciblée, la lecture des contrats et des démonstrations fonctionnelles documentées. Les audits Astra Medium demandés alimentent les fiches. Sol reste responsable du code produit, de l’intégration, de la relecture et des décisions de livraison selon [AGENTS.md](../AGENTS.md).
