# blood_screen 0.1.0

`Screen(id, area, window, Filter {})` provides CPU BGRA frames for a scoped source. The root grants `Native` and a monotonic clock. For file capture provide `Live` and call `Screens.record`. Use `Screens.record_filtered` on macOS to exclude display windows by ID or hide desktop icons and the Dock. Use `Screens.list` for direct sources. A portal caller owns one `Screens.select` result across segments and must call `Screens.finish` exactly once. Pass a shared capture control to `record` or `segment` for synchronized starts. [Session usage](../../../blood-docs/CAPTURE.md#sessions-et-audio). Callers must own their session on one thread until the block ends. The SDK handle stays private. Respect the 64 MiB frame bound.

[Source grants and examples](../../../blood-docs/CAPTURE.md) · [Beam Rust reference](../../../packages/capture/src/screen/)

The package manifest selects XCB and the desktop portal with PipeWire, WGC and D3D11, or ScreenCaptureKit. Keep screen.h and the Blood structs in sync when changing the C ABI. Sequence increments on new source frames. The timestamp is the monotonic read time in nanoseconds. A held frame can be read multiple times. Only XCB has been exercised end to end on a virtual display. Distribution remains internal pending hardware checks.
