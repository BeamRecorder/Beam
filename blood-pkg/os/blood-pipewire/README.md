# blood_pipewire 0.1.0

Linux PipeWire and SPA. Enumeration reads Audio/Source and Audio/Source/Virtual nodes. The microphone uses a node name or the default. System input sets stream.capture.sink. A two-second FIFO separates the PipeWire loop and writer. Corrupt blocks, overflow and timeouts fail the stream. Verified with isolated virtual nodes on Linux.

[Service ABI and resource lifetime](../../blood-audio-input/) · [CLI usage and observations](../../../blood-docs/CAPTURE.md#sessions-et-audio). The native SDK binding has no Beam runtime dependency.
