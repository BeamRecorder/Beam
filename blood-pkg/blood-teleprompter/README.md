# blood_teleprompter

A pure Blood script reader with no package dependencies. The host supplies elapsed milliseconds. The reader does no filesystem, clock, window or device access.

- `normalize(mut document)` checks the v1 schema, enforces the one-million UTF-16 code unit limit and clamps reading preferences. Invalid hex colours become null.
- `lines(text)` handles CRLF, LF and CR. Empty lines preserve paragraph spacing.
- `apply(mut reader, action)` handles the JSON commands in the [CLI example](../../apps/blood-cli/examples/teleprompter.jsonl). Continuous reading uses pixels per second. Next and previous move by logical line. Line mode advances every max(800, 2600 − 15 × speed) milliseconds when autoscroll is on.
- A capture host can pass a document as `config.teleprompter` to `prepare`. The host writes a timestamped copy under the session directory. A draft held by the reader is private to the process.

The transport has a separate one-MiB line limit. Long wrapped lines can occupy several display rows. The desktop currently uses one editable field per paragraph. Changes during live playback do not update the initial recording copy.
