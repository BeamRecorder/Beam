# blood_annotations

Pure Blood geometry for the Static canvas. `Mark` uses coordinates in the 640 × 360 view. Tools 1, 2, 4, 5 and 8 denote crop, arrow, rectangle, straight pen stroke and highlight. `valid` rejects off-canvas or degenerate input. `lines` emits segments shared by the UI and CPU renderer. `crop` selects the last crop rectangle. `paint` expects a mutable RGBA plane of 640 × 360 pixels at the end of the supplied buffer.

The current session holds up to 512 marks and supports undo/redo. Annotations are included in still exports. The host saves the visible marks in settings/blood-editor-v1.json with editor-settings-save. The undo stack lasts for the current session. Text, arbitrary paths and imported images remain open.
