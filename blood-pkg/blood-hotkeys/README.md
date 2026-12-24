# blood_hotkeys 0.1.0

Conversion pure des touches du [HUD historique](../../apps/desktop/src/components/hud/useHudState.ts). Ce paquet ne lit aucun événement. Il n'utilise que la bibliothèque standard Blood. Le paquet [X11](../os/blood-x11-hotkeys/) est facultatif.

Depuis la racine, `bash scripts/blood/example.sh hotkeys` construit [un consommateur indépendant](../../blood-docs/examples/hotkeys/main.blood) dans un répertoire temporaire.

- `parse("Mod+Shift+K", false)` donne un `Option<Chord>`. Une chaîne vide, plus de 128 octets, un modificateur dupliqué, une touche inconnue ou plusieurs touches principales donnent `.None`. Une valeur vide dans les préférences désactive le raccourci.
- `Chord.key` représente le symbole X11. Le masque additionne Maj 1, Ctrl 2, Alt 4 et Super 8. Mod représente Command si le second argument vaut vrai, Ctrl sinon. Les valeurs sont copiables et ne réclament aucune libération.
- `code(chord, platform)` donne la touche et quatre booléens. Utiliser uniquement des accords issus de `parse`. Lettres ASCII, chiffres, F1–F12, flèches, espace, entrée, échap, suppression, retour arrière, début, fin, virgule et point sont reconnus. Le travail est linéaire en taille de chaîne.

| Plateforme | Conversion | Limite |
|---|---|---|
| Linux et autres chaînes | Symbole inchangé | Le gestionnaire doit lire la disposition active |
| windows | Virtual Key | Ponctuation dépendante du clavier, système non exécuté |
| macos | Carbon ANSI | Positions physiques, système non exécuté |

Un raccourci local appartient à la vue qui a le focus et peut être une touche seule, comme Échap. Le HUD demande un modificateur pour réserver une combinaison globale. En cas de conflit, la première réservation reste active. L'interface ne signale pas encore l'échec. Ne pas traiter une conversion réussie comme une réservation.

Implémentation Beam sans code tiers embarqué. Aucun binaire SDK à redistribuer. Conserver les conditions de licence du dépôt, publication séparée non autorisée par cette fiche. Pour ajouter une touche, compléter les trois conversions, mettre à jour la version du manifeste et rejouer le consommateur et les [scénarios de capture](../../blood-docs/CAPTURE.md#raccourcis-du-hud).
