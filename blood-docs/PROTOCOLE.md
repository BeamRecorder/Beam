# Une action, une commande JSON

[Plan](README.md) · [Moteur et hôtes](HOTES.md) · [Contrat documentaire de Beam](../docs/architecture/authoring-protocol.md)

## Contrats de départ

Le point d’entrée distribue les requêtes vers deux contrats existants. Une requête ambiguë doit être refusée. Le client graphique, le CLI et MCP ont les mêmes droits et validations à capacités égales. Les exemples ci-dessous décrivent les contrats à porter. Le [prototype actuel](../engine/blood/dispatch.blood) n’en implémente qu’une partie et possède encore des commandes expérimentales.

### Sous-ensemble exécutable

Consulter le [guide du CLI](BUILD.md) et envoyer `{"id":"catalog","command":"commands-list"}` pour voir les commandes, les méthodes documentaires et les opérations disponibles. Le catalogue décrit les routes reconnues, sans garantir la présence du matériel ou des permissions.

| Famille | Disponible dans le prototype |
|---|---|
| Scène | `static-open`, `motion-open`, `background-set`, `padding-set`, `radius-set`, lecture et zoom |
| Document v1 | `snapshot`, `transaction`, `undo`, `redo`, une piste et sept mutations |
| Hôte CLI | `media-open`, `export-start`, `x11-screenshot`, `x11-record` |

La pause de lecture utilise `playback-pause`. Garder `pause` pour la capture. Les extensions X11 sont synchrones et distinctes du cycle historique `prepare`, `start`, `stop`. Les réglages de la scène ne modifient pas les révisions du document. Le CLI et le playground ont chacun leur session en mémoire. Le transport interprocessus et le serveur MCP restent à réaliser.

### Capture

Reprendre [command.rs](../packages/capture/src/protocol/command.rs), [response.rs](../packages/capture/src/protocol/response.rs) et [json_lines.rs](../packages/capture/src/protocol/json_lines.rs). Une ligne UTF-8 par requête et réponse, identifiant chaîne, commande en kebab-case, paramètres à plat. Limite d’entrée de 1 Mio hors LF. Vider la sortie après réponse et poursuivre après une ligne invalide.

```json
{"id":"cap-01","command":"source-preview","source":"sck:window:42","maxWidth":640,"maxHeight":360}
```

Utiliser un identifiant obtenu avec `discover`. Les valeurs ci-dessous illustrent le résultat de `status` au repos et une erreur de transition.

```jsonl
{"requestId":"cap-02","ok":true,"result":{"state":"idle","sessionId":null,"manifestPath":null,"systemAudioLevel":null,"screenAvailable":true,"screenCaptureError":null,"inputCaptureError":null}}
{"requestId":"cap-03","ok":false,"error":{"code":"invalid-transition","message":"No active recording"}}
```

- [ ] Découverte et mesures — `discover`, `resolve-display`, `gpu-usage`, `capabilities`, `formats`, `source-bounds`.
- [ ] Permissions et entrées — `permissions`, `input-access-status`, `request-input-access`, `pick-screen-color`.
- [ ] Sélection — `source-preview`, `window-selection-preview`, `prepare-region-selection`, `cancel-region-selection`, `screenshot`.
- [ ] Session — `prepare`, `start`, `pause`, `resume`, `cancel`, `discard`, `stop`, `status`.
- [ ] Préécoute — `start-system-audio-preview`, `system-audio-preview-level`, `stop-system-audio-preview`.
- [ ] Conserver le [modèle de configuration](../packages/capture/src/model/config.rs), ses valeurs par défaut, le manifeste de pistes, les identifiants de source et les codes d’erreur. Signaler une capacité indisponible sans produire de fausse session.

### Documents

Conserver [DocumentRequest](../packages/engine/src/document/endpoint-types.ts) et [DocumentTransaction](../packages/engine/src/document/transaction-types.ts). Exemple pour une session de document image déjà ouverte à la révision 7.

```jsonl
{"version":1,"id":"doc-1","method":"snapshot"}
{"version":1,"id":"doc-2","method":"transaction","transaction":{"version":1,"documentId":"still-01","operationId":"edit-9","actorId":"local","expectedRevision":7,"commands":[{"type":"still.settings.patch","payload":{"format":"webp","quality":0.9}}]}}
{"version":1,"id":"doc-3","method":"undo","expectedRevision":8}
{"version":1,"id":"doc-4","method":"redo","expectedRevision":9}
```

- [ ] Garder `version`, `id`, `ok` et le résultat ou l’erreur documentaire. Conserver les événements avec ancienne et nouvelle révision.
- [ ] Extraire les registres de commandes de [l’engine](../packages/engine/src/commands/) et mapper les opérations vidéo, image, scène, animation, calques et assets vers leurs types existants.
- [ ] Valider le lot entier avant publication. Un échec conserve document et historique. Un lot vide ne crée pas de révision. Une transaction réussie représente un geste annulable.
- [ ] Reprendre les conflits de révision, le dédoublonnage par identifiant et la borne de l’historique. Une répétition réseau ne doit jamais provoquer une seconde coupe ou deux captures.

## Extensions proposées

Les noms de cette section restent à figer en P01. Ne pas introduire de seconde commande pour une opération documentaire existante.

| Action | Commande ou famille | Effet attendu |
|---|---|---|
| Ouvrir un projet ou une vue | `project-open`, `editor-open`, `capture-open` | Identifiant du document et état de session |
| Sélectionner outil, piste, calque ou panneau | `tool-select`, `selection-set`, `panel-set` | État d’interaction distinct de l’historique |
| Changer le mode | `editor-mode-set` | Static ou Motion et résultat de conversion |
| Déplacer, couper, rogner, masquer, annoter | `transaction` et types enregistrés | Une nouvelle révision validée |
| Prévisualiser un geste continu | `gesture-begin`, `gesture-update`, `gesture-cancel` | État éphémère avec identifiant de geste |
| Lire, chercher, avancer | `play`, `seek`, `advance`, pause de lecture à distinguer de la pause de capture | Temps explicite, position et frame |
| Configurer une préférence | `preference-set` | Valeur validée et persistée |
| Rendre une image ou exporter | `frame-render`, `export-start`, `job-cancel` | Ressource ou tâche identifiée puis état final |
| Transcrire, corriger, publier les légendes | `transcribe-start`, transaction, `build-transcript` | Mots horodatés, corrections et texte exportable |
| Inspecter un hôte | `commands-list`, `schema-get`, `capabilities` | Schémas, versions et disponibilités effectives |

- [ ] Établir le tableau exhaustif bouton, raccourci, menu, geste, intention JSON, préconditions, droits, retour, erreurs et annulation. Aucun contrôle actif ne doit contourner le registre.
- [ ] Pour un glissement, conserver les mises à jour temporaires dans la session et valider la position finale en une transaction. Échap abandonne la prévisualisation. Le survol purement décoratif reste local.
- [ ] Résoudre les collisions du prototype, notamment `pause` et les commandes de démonstration. Maintenir les noms de capture existants. Versionner toute rupture avec migration documentée.
- [ ] Générer les schémas et l’aide CLI depuis le même registre. Documenter les événements, les tâches longues, leur progression et leur terminaison, y compris les annulations concurrentes.
- [ ] Séparer les réponses JSONL des journaux techniques et du canal d’événements. N’enregistrer ni secrets, ni fichiers privés, ni entrées brutes dans les traces rejouables.
- [ ] Définir un transport local authentifié pour une instance déjà ouverte. Exposer uniquement les capacités autorisées à MCP. Un appel de partage externe ou d’accès matériel nécessite les droits correspondants.
- [ ] Rejouer une session complète depuis un projet initial identique et comparer révision, ordre des calques, plage de lecture et produit exporté. Distinguer les opérations dépendantes du matériel de celles rejouables hors ligne.
