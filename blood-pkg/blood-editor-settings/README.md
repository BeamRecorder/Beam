# blood-editor-settings

Blood-only value types and validation for the version 1 style sidecar. No filesystem or window dependencies. The host owns persistence. Query the schema for numeric ranges and available controls. Apply a complete settings object because omitted fields take defaults. Use get before editing a single field.

```jsonl
{"id":"schema","command":"editor-settings-schema"}
{"id":"read","command":"editor-settings-get"}
{"id":"apply","command":"editor-settings-apply","settings":{"version":1,"canvas":{"palette":12,"padding":38,"radius":17},"cursor":{"enabled":false,"size":71},"zoom":3}}
{"id":"save","command":"editor-settings-save"}
```

Open a project before saving. Save writes `settings/blood-editor-v1.json` alongside the original project document. It does not save timeline edits. The legacy cursor reader imports visibility and size only. Linux round trip verified on a screenshot project. Windows and macOS pending.
