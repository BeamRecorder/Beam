# blood_capture_clock 0.1.0

Blood standard library only. One control per recording segment. Pass it by borrow to the participating tasks. The ready latch counts down once per input. The armed latch signals readiness to the controller. A gated take waits for release before timestamping the first video frame. The first video worker establishes the monotonic epoch in nanoseconds. Pause, resume, mute, stop and cancel share atomic state. Cancel releases waiting workers. The session host uses a new control on resume so the manifest retains the pause interval.

[Capture flow](../../blood-docs/CAPTURE.md#sessions-et-audio) and [host usage](../../apps/blood-cli/session.blood). The clock does not measure hardware drift.

Call `defer blood_capture_clock.close(move control)` in the owning scope after creating a control. The optional camera preview slot holds at most one sample under 2 MiB. A consumer requests the next sample by taking the previous one. The producer uses a nonblocking lock.
