# blood_storage 0.1.0

Bibliothèque Blood autonome, uniquement std.sys.Fs. [Exemple](../../blood-docs/examples/storage/main.blood) et [observations](../../blood-docs/PARITE.md#blood-storage).

- `read(path, limit)` limite les octets et refuse les liens symboliques finaux via le SDK. Employer un répertoire parent de confiance et réserver les noms de destination. Les chemins sont locaux, sans URI ni NUL.
- `begin(destination)` crée un dossier privé voisin (0700 sous POSIX). Utiliser `defer` et `discard` uniquement sur le dossier obtenu. Le retour faux signale un échec du nettoyage.
- `publish(file, destination)` synchronise le contenu et crée un lien physique sans écrasement. Cette opération requiert un même volume avec prise en charge des liens physiques.
- `replace(path, bytes)` et `save(path, text)` utilisent AtomicFile, mode 0600, puis remplacent la cible après synchronisation. `disk_full(kind)` identifie ENOSPC. Les erreurs avant publication remontent à l'appelant. Un booléen faux après publication indique que la synchronisation du répertoire reste incertaine.
- `draft(path)` réserve le suffixe .beam-draft. Un seul écrivain par document. Sauvegarder ce chemin, relire et valider avant `promote(path)`. Le brouillon reste disponible entre deux processus. Une interruption brutale peut laisser un temporaire SDK incomplet. Ne jamais le promouvoir. Aucun balayage des dossiers étrangers.

Références Beam dans packages/capture/src/storage/atomic_file.rs et staged_file.rs. Exécution Linux. Durabilité des répertoires et comportement des liens à confirmer sur Windows et macOS.

Le client de documents conserve un verrou exclusif sur `<document>.lock` pendant les opérations sur le fichier et son brouillon. Tous les écrivains doivent utiliser ce même verrou. Ne pas supprimer le fichier de verrouillage. Dans un répertoire de confiance, réserver les noms `.<document>.blood-tmp-<pid>-<nonce>` et leur équivalent pour le brouillon. Sous verrou, `cleanup_locked` supprime ces seuls fichiers ordinaires et renvoie leur nombre. Les liens symboliques sont ignorés. Une erreur de nettoyage interrompt l’opération.
