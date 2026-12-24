# blood_audio_input 0.1.0

Native input service for uncompressed stereo PCM. [CLI example and measurements](../../blood-docs/CAPTURE.md#sessions-et-audio). Supply the three OS services and provide `Live` at the binary boundary. The linker selects the current OS. The host owns file paths and permission grants.

- `record(path, system, duration_ms, device)` creates an exclusive WAV in a private folder. Use `record_synced` to join a shared capture clock. The device is an exact native input identifier or an empty string for the default. System recording uses the default output.
- The WAV format follows packages/capture/src/system_audio/wav.rs with a 44-byte header and interleaved little-endian 32-bit floats at 48 kHz, 8 bytes per frame. A session segment can last up to three hours. Higher-level timed CLI commands limit duration separately.
- The low-level Inputs service is for trusted platform adapters. 0 selects microphone, 1 selects loopback, 2 and 3 monitor output and microphone respectively. A handle belongs to one task and must be released once, on its opening thread. Never expose a handle to JSON or transfer it across tasks. `read` borrows the destination until return. Requests must contain a whole number of stereo frames. The recorder consumes 5 ms at a time.
- The OS adapters convert to the requested format. Input hardware clocks and hot-swap recovery are outstanding. In-session audio and video use the same monotonic start gate. Validate real input latency before distribution.

For a microphone monitor opened with source 3, `spectrum(handle, mut state)` reads a snapshot of the newest 128 frames. The native input retains 1,024 bytes for this purpose, initially zero. Use one analyser per monitor. The existing `Inputs.level` returns the peak. WASAPI drains packets on demand, so choose one sampling method per display tick. Keep recording handles separate from monitors.
