# blood_history 0.1.0

Run `scripts/blood/example.sh history` to build the [standalone consumer](../../blood-docs/examples/history/main.blood). The caller owns the current state and validates drafts before `commit`. Equal drafts leave both stacks intact. Each distinct commit clears redo. The maximum state count includes the active head. A limit of one keeps no past states.

`undo` and `redo` return optional owned values. A v1 snapshot includes the active state at the end of undo. Restoring an unknown version, excess length or mismatched head yields empty history. Snapshot cost grows with retained state size. Eviction shifts past entries. No external resources or dependencies.

Linux x86-64 executed. Portable macOS and Windows code remains unverified. Derived from [Beam history](../../packages/engine/src/history/). Update the snapshot version and [parity record](../../blood-docs/PARITE.md#blood-history) if representation changes. Internal distribution under Beam's terms only.
