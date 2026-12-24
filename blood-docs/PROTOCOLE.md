# Une action, une commande JSON

[Plan](README.md) · [Moteur et hôtes](HOTES.md) · [Contrat documentaire de Beam](../docs/architecture/authoring-protocol.md)

## Contrats de départ

Le point d’entrée distribue les requêtes vers deux contrats existants. Une requête ambiguë doit être refusée. Le client graphique, le CLI et MCP ont les mêmes droits et validations à capacités égales. Les exemples ci-dessous décrivent les contrats à porter. Le [prototype actuel](../engine/blood/dispatch.blood) n’en implémente qu’une partie et possède encore des commandes expérimentales.

### Sous-ensemble exécutable

#### Raccourcis configurables

[Exemple JSONL](../apps/blood-cli/examples/shortcut-bindings.jsonl). Utiliser un profil temporaire pour rejouer les écritures. Le lecteur applique dans l'ordre le catalogue embarqué, les entrées de `preferences.json` sous `shortcuts`, puis les entrées de `blood-shortcuts.json` à la racine de `BEAM_USER_DIRECTORY`. L'original Electron reste intact.

- `shortcuts-list` retourne la liste des actions avec identifiant, portée, contextes, groupe, section, titre anglais, type, touches courantes, défaut et alias. Le catalogue décrit les préférences disponibles. Les commandes et fenêtres consommatrices doivent encore prendre en charge chaque action.
- `shortcuts-set` reçoit `action` et `keys`. Une chaîne vide désactive l'action. Avec `reset: true`, la valeur du catalogue remplace les touches. Un identifiant inconnu, une combinaison non prise en charge ou un fichier illisible ne doivent pas déclencher d'écriture.
- Si `result.applied` est faux, afficher les actions de `result.conflicts`. Pour confirmer, rejouer la même requête avec cette liste exacte dans `release`. La comparaison est refaite sous verrou. Une divergence entraîne une nouvelle proposition. La confirmation désactive les actions concernées et assigne la nouvelle combinaison dans une seule sauvegarde. Les alias ne restent actifs que sur le raccourci par défaut.
- `hud-shortcut-resolve` résout une action de capture selon la phase en cours, sans exécuter la commande résultante.
  Au repos, les actions `capture.studio`, `capture.screenshot`, `capture.instant`, `capture.screen`, `capture.window`, `capture.region` et `app.settings` correspondent aux commandes du lanceur. Pendant la sélection, `capture.confirm` donne `take`. [Scénarios](CAPTURE.md#commandes-locales-du-lanceur).

Pour réimporter les définitions historiques après modification de Vue, lancer `bun --tsconfig-override tsconfig.app.json scripts/blood/shortcut-catalog.mjs`. Le binaire Blood ne dépend ni de Bun ni de Vue à l'exécution.

Consulter le [guide du CLI](BUILD.md) et envoyer `{"id":"catalog","command":"commands-list"}` pour voir les commandes, les méthodes documentaires et les opérations disponibles. Le catalogue décrit les routes reconnues, sans garantir la présence du matériel ou des permissions.

| Famille | Disponible dans le prototype |
|---|---|
| Scène | `static-open`, `motion-open`, `background-set`, `padding-set`, `radius-set`, lecture et zoom |
| Document v1 | `snapshot`, `history-snapshot`, `transaction`, `undo`, `redo`, V1/V2/A1 et 18 mutations dont `clip.duplicate`, `clip.rippleDelete` et `track.zIndex` |
| Hôte CLI | `media-open`, `video-frame`, `frame-render`, `export-start`, [capture native et tâches asynchrones](CAPTURE.md), commandes X11 historiques |

La pause de lecture utilise `playback-pause`. Garder `pause` pour la capture. Les extensions X11 sont synchrones et distinctes du cycle historique `prepare`, `start`, `stop`. Les réglages de la scène ne modifient pas les révisions du document. Le CLI et le playground ont chacun leur session en mémoire. Le [client de capture Electron communique avec le CLI par JSON Lines](CAPTURE.md#sessions-et-audio). Le branchement de toutes les fenêtres et le serveur MCP restent à réaliser.

### Choix des périphériques

`camera-discover` et `microphone-discover` renvoient des listes avec `id`, `label` et `backend`. Recopier l’identifiant brut dans `config.cameraId` avec `camera: true`, ou `config.microphoneId` avec `microphone: true` lors de `prepare`. Sans identifiant, les anciens booléens continuent à utiliser les appareils définis au lancement. Le son système utilise `systemAudio: {"mode":"default-output"}` ou `null`.

Le moteur vérifie l’appareil explicite par une nouvelle énumération avant d’ouvrir la session. Une caméra exige une autorisation nominative `BEAM_CAMERA_ID` ou la sélection parmi les caméras disponibles via `BEAM_CAMERA_SELECTION=1`. Le micro exige `BEAM_MIC_OUTPUT`. Un identifiant fixé au lancement via `BEAM_CAMERA_ID` ou `BEAM_MIC_ID` a priorité et limite le choix. Une sélection absente de la liste est refusée sans substitution silencieuse. La préécoute accepte aussi `{"id":"meter","command":"start-microphone-preview","microphoneId":"BeamMic"}` avec un identifiant issu de la découverte. Omettre le champ pour reprendre le choix du processus. Un changement vers un identifiant introuvable ferme l’ancien micro. Interroger `microphone-preview-spectrum` pour la cible du vumètre de Beam ou `microphone-preview-level` pour la crête historique. Les deux renvoient `result.level` entre 0 et 1. Pour libérer le flux, appeler `stop-microphone-preview`. La commande autonome `microphone-record` conserve le choix du processus.

### Préférences d’enregistrement

`recording-settings-get` lit les préférences effectives. `recording-settings-patch` modifie les propriétés indiquées dans `settings` et renvoie `settings` et `durable`. L’[exemple JSONL](../apps/blood-cli/examples/recording-settings.jsonl) écrit dans `BEAM_USER_DIRECTORY/blood-capture.json`. Le fichier Electron `preferences.json` reste intact. Le HUD lit ces changements à son prochain démarrage. La mise à jour refuse les clés inconnues, les modes de barre non pris en charge et les options de curseur incompatibles.

`panel-place` calcule le rectangle d’une fenêtre sans ouvrir de bureau. Fournir `screen`, `desired`, `avoid` et éventuellement `minimum` et `gap`. Les coordonnées sont absolues et toutes les dimensions utilisent la même unité. Le [scénario](../apps/blood-cli/examples/panel-place.jsonl) montre le cas sans espace disponible, qui renvoie `null`. Un rectangle invalide renvoie `invalid-configuration`.

### Téléprompteur

Le [scénario JSONL](../apps/blood-cli/examples/teleprompter.jsonl) charge le texte, lance la lecture, avance de 1 500 ms et change de ligne. Utiliser `teleprompter-get`, `teleprompter-set`, `teleprompter-edit`, `teleprompter-play`, `teleprompter-pause`, `teleprompter-reset`, `teleprompter-next`, `teleprompter-previous`, `teleprompter-advance` avec `elapsedMs` et `teleprompter-scroll` avec `scrollTop`. Le moteur conserve le brouillon en mémoire. L’interface et le CLI utilisent le même [lecteur](../blood-pkg/blood-teleprompter/).

Pour joindre le script à une prise, copier le champ `result.document` dans `config.teleprompter` de la commande `prepare`. La copie initiale est horodatée dans `session-<id>/session/teleprompter.json`. Sans cette option, aucun texte n’est enregistré.

### Annotations et réglages

Après `library-open`, utiliser `static-open`, puis `static-annotate` avec les coordonnées du canevas 640 × 360. L’[exemple JSONL](../apps/blood-cli/examples/annotate.jsonl) illustre la flèche, le recadrage, `static-undo`, `static-redo` et le rendu PNG. `scene-get` expose les formes dans `scene.marks`.

`editor-settings-schema`, `editor-settings-get` et `editor-settings-apply` décrivent et modifient le style. `editor-settings-save` écrit le style et les formes visibles dans `settings/blood-editor-v1.json` à côté du projet. Si ce fichier est illisible à l’ouverture, corriger le fichier puis rouvrir le projet avant d’enregistrer. Le chargement et la récupération de la timeline conservent les formes de la session sur le média ouvert. Seules les formes visibles persistent après fermeture.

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

### Persistance du montage dans le CLI

Configurer BEAM_DOCUMENT avec un fichier dédié sur un volume local. Réserver aussi son voisin .beam-draft. Un seul écrivain. Limite de 8 Mio. Le chemin n'est jamais fourni dans une requête.

```jsonl
{"id":"a","command":"document-open","documentId":"edit","sourceDurationMs":1500}
{"id":"b","command":"document-save"}
{"id":"c","command":"document-stage"}
{"id":"d","command":"document-load"}
{"id":"e","command":"document-recovery"}
{"id":"f","command":"document-recover"}
```

save remplace le document et laisse tout brouillon indépendant intact. stage remplace seulement le brouillon. load rouvre le document, recovery inspecte le brouillon sans modifier la session, recover le publie après validation. Vérifier le brouillon avant récupération, car il peut être plus ancien. Un résultat durable=false signifie que le fichier est visible mais la synchronisation du dossier reste incertaine. Les instantanés v1 contiennent le montage et sa révision. La réouverture réinitialise historique, commandes mémorisées et état de lecture. Ouvrir les médias avant le chargement pour exporter. Seules les durées sont comparées.
