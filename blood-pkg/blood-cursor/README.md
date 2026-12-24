# blood-cursor

Positions normalisées du pointeur, sans dépendance de rendu, d’interface ni de système d’exploitation.

```blood
namespace cursor_example

pub fn midpoint() -> Option<blood_cursor.Position> {
    let path = blood_cursor.Telemetry { samples: [
        blood_cursor.Position { time_ms: 0, cx: 0.1, cy: 0.2 },
        blood_cursor.Position { time_ms: 100, cx: 0.9, cy: 0.6 },
    ] }
    blood_cursor.at(path, 50.0)
}
```

Le point demandé à 50 ms a pour coordonnées normalisées (0,5 et 0,4). Les échantillons sont triés par temps de session croissant. Le dernier échantillon à un instant donné prévaut. La recherche est dichotomique et ne traverse pas les interruptions de visibilité.

- `encode` produit le journal des déplacements en nanosecondes et les positions v2 en millisecondes. L’appelant fournit des coordonnées finies et des temps ordonnés. Seules les 216 000 dernières positions apparaissent dans le second fichier.
- `decode` accepte les positions v2 ordonnées, refuse plus de 32 Mio ou 216 000 échantillons et contrôle les coordonnées visibles.
- `at` prend un temps absolu dans la session. Ajouter le décalage du segment au temps local de la vidéo avant l’appel. Le lecteur de `blood-cursor-packs` effectue cette conversion.

L’hôte X11 collecte les positions sur les images enregistrées. Les packs, le décodage PNG/SVG et le point actif restent dans `blood-cursor-packs`. Les clics, les changements de forme, les facteurs DPI par écran et la collecte séparée sur Wayland, Windows et macOS restent à valider ou à implémenter.
