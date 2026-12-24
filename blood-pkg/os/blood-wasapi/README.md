# blood_wasapi 0.1.0

Windows WASAPI and COM. The host must use an MTA-compatible thread. Enumeration returns active endpoint identifiers. The render endpoint uses shared loopback. The capture endpoint uses a requested ID or the default input. Silent packets and idle loopback are handled separately. Device invalidation and discontinuity stop the stream. Compiled for Windows x64 on Linux. Hardware execution and endpoint changes remain unverified.

[Service ABI and resource lifetime](../../blood-audio-input/) · [CLI usage and observations](../../../blood-docs/CAPTURE.md#sessions-et-audio). The native SDK binding has no Beam runtime dependency.
