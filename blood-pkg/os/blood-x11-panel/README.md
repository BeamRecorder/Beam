# blood_x11_panel

Blood bindings for a Linux XCB panel owned by the current process. The C bridge links to libxcb. The caller must open the window hidden with a unique title, then subscribe before showing it. The watcher observes only enter and leave events on that window. It does not subscribe to keyboard or desktop input.

- `undecorate(title)` requests a borderless panel.
- `watch(title)` creates a linear subscription. Pair it with `defer blood_x11_panel.unwatch(move watch)` before closing the window.
- `hover(watch)` drains pending crossing events without waiting. None means unavailable, including on other platforms. Use the UI toolkit’s hover state as a fallback.

See the [Blood desktop client](../../../apps/blood-beam/hud/panel.blood). The package does not exclude windows from screen capture. XWayland behaviour depends on the compositor.
