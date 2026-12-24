# blood_video_reader 0.1.0

`frame(path, width, height, start_us, mut out)` fills one packed RGBA8 slice. `frames(path, width, height, start_us, step_us, count)` returns owned bytes for a bounded sequence. Use local trusted files. Both need the native service and filesystem access. Time is in microseconds. The byte limit is 128 MiB. A sequence has 1–256 samples. The native session is released before returning. Unsupported decodes return false or None and filesystem errors propagate.

Linux uses GStreamer and installed codecs. Windows uses Media Foundation and macOS uses AVAssetImageGenerator. The [command guide](../../../blood-docs/CAPTURE.md) covers the Linux preview and single frame path. Windows and macOS playback remain unverified. Keep platform SDK flags in the manifest and verify the installed codec plugins before redistribution.
