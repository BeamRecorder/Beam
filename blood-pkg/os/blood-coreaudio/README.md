# blood_coreaudio 0.1.0

macOS 13 or later. CoreAudio device UIDs select the input, AVAudioEngine provides PCM and ScreenCaptureKit captures system audio. AVAudioConverter resamples. Grant microphone and screen capture before starting. Include NSMicrophoneUsageDescription in the application bundle. The CLI does not prompt for microphone permission. A two-second FIFO bounds buffered data. Apple SDK compilation and device execution remain unverified.

[Service ABI and resource lifetime](../../blood-audio-input/) · [CLI usage and observations](../../../blood-docs/CAPTURE.md#sessions-et-audio). The native SDK binding has no Beam runtime dependency.
