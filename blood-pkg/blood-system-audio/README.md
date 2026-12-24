# blood_system_audio 0.1.0

Default output loopback through [blood_audio_input](../blood-audio-input/). Supply Inputs at the root. Call `start`, poll `level` for the normalized peak, then `stop` once on the same thread. A missing level indicates a lost source. The controller handles repeated preview requests. `record` writes a standalone float WAV to a new file in a private directory. The combined recorder uses the same service with a shared clock.

[Source contract](../../packages/capture/src/system_audio/) and [CLI usage](../../blood-docs/CAPTURE.md#sessions-et-audio). Per-application exclusions and automatic switching after device loss remain open.

Run `bash scripts/blood/example.sh system-audio` to build the [standalone consumer](../../blood-docs/examples/system-audio/main.blood). It opens the default loopback, reads its peak, closes the preview, and records 500 ms in a temporary directory removed on exit. Use an isolated audio server when no desktop sound should be captured. The monitor handle belongs to the calling thread. Stop once even if level returns None. Recording returns false on capture failure and propagates filesystem errors. Use a private, new output path.

[Linux evidence](../../blood-docs/PARITE.md#microphone-et-audio-système). Linux uses PipeWire, Windows uses WASAPI and macOS uses the native adapter. Windows and macOS device runs are pending. Rerun the standalone example when changing adapter APIs or SDK revisions. The package links host system libraries through the adapters. No SDK binaries are bundled. Review adapter notices and system SDK licensing before distribution.
