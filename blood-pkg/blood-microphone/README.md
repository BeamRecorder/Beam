# blood_microphone 0.1.0

Standard library only. `devices` parses bounded UTF-8 identifier and name pairs separated by NULs. `gain` initializes mute state. `apply` processes borrowed interleaved F32LE stereo at 48 kHz. A mute transition takes 720 frames, matching the 15 ms ramp in apps/desktop/src/api/microphone-recorder.ts. Retain the state between blocks. The input driver and file writer live in [blood_audio_input](../blood-audio-input/).

[Example and limits](../../blood-docs/CAPTURE.md#sessions-et-audio). Device identifiers are local to the selected native backend. Chromium device hashes cannot select native hardware.

Run `bash scripts/blood/example.sh microphone` with the pinned SDK to build a [standalone consumer](../../blood-docs/examples/microphone/main.blood). The example parses one device and follows the mute ramp across 720 stereo frames. Invalid buffers return false before modifying gain. Caller owns the buffer and retains the gain between calls. No external runtime, SDK binding or bundled device code. Re-run after changing the PCM format or compiler. [Linux evidence](../../blood-docs/PARITE.md#microphone-et-audio-système). Hardware and cancellation checks on macOS and Windows remain open.

## Frequency meter

Create one state with `blood_microphone.analyser()` per stream. Call `blood_microphone.spectrum(mut state, stereo)` on the newest 128 frames of interleaved stereo F32LE (1,024 bytes). Invalid sizes and non-finite samples return `.None`. Retain the state between readings and replace it on a device change.

The analyser averages channels, applies a Blackman window and a radix-2 FFT, then smooths the 64 magnitudes with the previous reading weighted at 0.6. It maps −100 to −30 dB into bytes, divides their sum by 3,200 and clamps at one. The caller applies display smoothing. [Offline comparison with Web Audio](../../blood-docs/preview/microphone-spectrum.json).
