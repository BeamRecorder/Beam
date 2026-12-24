# blood_camera_input 0.1.0

Build the [standalone consumer](../../blood-docs/examples/camera-input/main.blood) from the repository root with `scripts/blood/example.sh camera-input`. It enumerates cameras without opening a stream unless you grant an exact ID via `BLOOD_PREVIEW_CAMERA`. When explicitly enabled it reads up to 30 frames at 640 × 480 and prints metadata only.

`stream(id, width, height, limit)` uses the caller's `blood_webcam.Receiver` and native services. The same call selects V4L2, AVFoundation or Media Foundation at compile time. No process or encoder runs on the raw path. `Cameras.discover` and `Cameras.record` are provided through `Live` for hosts that also grant filesystem, process and clock services. Recording additionally needs FFmpeg and a `blood_capture_clock.Control` shared with any concurrent tracks. See [sessions](../../blood-docs/CAPTURE.md#sessions-et-audio). Use the host to stage files and validate outputs.

[Platform constraints and provenance](../../blood-docs/CAPTURE.md). Keep the three adapter versions and `blood_webcam` aligned. Linux V4L2 delivered 30 consecutive frames at 640 × 480 from a physical camera. The frames were neither saved nor displayed. Windows and macOS acquisition remain unverified.
