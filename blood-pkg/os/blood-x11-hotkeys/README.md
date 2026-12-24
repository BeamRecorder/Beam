# blood_x11_hotkeys

Adaptateur Linux facultatif, lié aux bibliothèques système libxcb et libxcb-xkb (licence MIT/X11, non embarquées). Autoriser la FFI et fournir le service Native.

Passer les deux valeurs de [Chord](../../blood-hotkeys/) à `register(symbol, mods)`. Vérifier `active(r)` puis appeler `pressed(r)` depuis la boucle de la fenêtre. Toujours terminer par `unregister(move r)`, même en cas d'échec. Chaque réservation possède une connexion et ne reçoit que les événements de la combinaison réservée. Hors Linux, sans DISPLAY, sans répétition détectable XKB ou si une variante est occupée, la réservation est inactive. Une déconnexion ultérieure exige une nouvelle réservation.

La première colonne de la table X11 est lue à l'ouverture. Réenregistrer après changement de disposition. Les variantes de verrouillage sont réservées ensemble, puis annulées ensemble si le serveur refuse une variante. Xwayland ne garantit aucune interception dans les fenêtres Wayland natives. [Scénarios et limites](../../../blood-docs/CAPTURE.md#raccourcis-du-hud).

`shifted_symbols()` lit une fois le niveau Maj du clavier X11 pour les chiffres, la virgule et le point. Un vecteur vide indique que la carte est indisponible. Sinon, indexer les 128 octets avec la valeur ASCII de la touche de base. Zéro indique une entrée absente. La lecture ne réserve pas de touche, la connexion est libérée avant le retour. Cette conversion ne couvre ni les niveaux AltGr ni les changements de groupe pendant la saisie.
