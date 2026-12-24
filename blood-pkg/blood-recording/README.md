# blood_recording 0.1.0

`Region` uses source-local pixels and duration in ms. `valid` checks bounds, filename and duration. `encode` needs a `blood_webcam.Frames` provider, process and clock services. It writes one PNG or a bounded silent H.264 recording through FFmpeg stdin, closes the writer on completion and aborts it on frame failure. Use a new private destination. The host owns validation, publication and removal of partial files.

The input slice is reused. A blocked encoder can still delay frame reads. Timed capture defaults to 30 fps. Use `encode_synced` with a shared `blood_capture_clock.Control` to arm all tracks before releasing the start gate. The host closes the current segment on pause and creates a new control on resume. [Session layout and limitations](../../blood-docs/CAPTURE.md#sessions-et-audio). The state transition helpers follow Beam's Rust capture session, and cadence uses 100 ns ticks. The queue calculation limits buffering to one through three frames with a 64 MiB target.

See the [JSON example](../../apps/blood-cli/examples/record-async.jsonl), [Linux proof and platform matrix](../../blood-docs/CAPTURE.md). Retain the codec and FFmpeg distribution review before publishing. The encoder executable is supplied by the host.

## Standalone consumer

Run `bash scripts/blood/example.sh recording` for the [standalone example](../../blood-docs/examples/recording/main.blood). It imports only this package and its transitive Blood libraries. Repeat after any SDK or dependency update. The public state and capacity helpers require no capture device. Illegal transitions and invalid dimensions return None. Pressure state belongs to one producer. Feed a monotonic millisecond clock and a progress counter to `admit`. A stalled result after 30 seconds requires host intervention. It cannot interrupt a blocking pipe write.

| Platform | Validation |
|---|---|
| Linux x86-64 | Standalone consumer and segmented X11 session with virtual audio |
| Windows | WGC C object cross-compiled. Device run pending |
| macOS | ScreenCaptureKit source present. Device run pending |

The capacity calculation follows Beam's recording_queue.rs and the transitions follow session/state.rs. The 8K calculation is a policy example. The current native screen adapter rejects regions over 16,777,216 pixels. The borrowed frame provider and clock are owned by the caller. The encoder owns its child process. Failures propagate as capture or I/O errors. [Measured results](../../blood-docs/PARITE.md#blood-recording).

The two local dependencies are blood_webcam for frames and blood_capture_clock for synchronization. No encoder binary ships in this package. FFmpeg licensing depends on the selected build and codecs. Do not redistribute an executable without reviewing its license and the relevant codec terms.
