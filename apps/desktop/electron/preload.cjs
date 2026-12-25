const { contextBridge, ipcRenderer, webUtils } = require('electron');

const invoke = (command, payload) => ipcRenderer.invoke('capture:request', command, payload);

contextBridge.exposeInMainWorld(
  'capture',
  Object.freeze({
    ...require('./authoring/preload.cjs'),
    platform: process.platform,
    canLaunchAtStartup: process.argv.includes('--beam-installed'),
    pickScreenColor: () => ipcRenderer.invoke('screen-color:pick'),
    cancelScreenColorPicker: () => ipcRenderer.invoke('screen-color:cancel'),
    devCrossplatform: process.argv.includes('--beam-dev-crossplatform'),
    selectCaptureSource: (kind) => ipcRenderer.invoke('source-picker:open', kind),
    sourcePickerAction: (action) => ipcRenderer.send('source-picker:action', action),
    notifySourcePickerReady: () => ipcRenderer.send('source-picker:ready'),
    onSourcePickerState: (listener) => {
      const callback = (_event, state) => listener(state);
      ipcRenderer.on('source-picker:state', callback);
      return () => ipcRenderer.removeListener('source-picker:state', callback);
    },
    discover: () => invoke('discover'),
    capabilities: () => invoke('capabilities'),
    permissions: () => invoke('permissions'),
    inputAccessStatus: () => ipcRenderer.invoke('input-access:status'),
    requestInputAccess: () => ipcRenderer.invoke('input-access:request'),
    formats: (sourceId) => invoke('formats', { source: sourceId }),
    prepare: (config) => invoke('prepare', { config }),
    cancelRegionSelection: () => invoke('cancel-region-selection'),
    prepareRecording: (options = {}) => invoke('prepare-default-recording', { options }),
    startPreparedRecording: () => invoke('start-prepared-recording'),
    stopNativeRecording: () => invoke('stop-native-recording'),
    completeNativeRecording: () => invoke('complete-native-recording'),
    cancelPreparedRecording: () => invoke('cancel-prepared-recording'),
    discardRecording: (sessionId) => invoke('discard-recording', { sessionId }),
    startRecording: (options = {}) => invoke('start-default-recording', { options }),
    start: (config) => (config ? invoke('start-recording', { config }) : invoke('start')),
    pause: () => invoke('pause'),
    resume: () => invoke('resume'),
    stop: () => invoke('stop'),
    status: () => invoke('status'),
    getRecordingDiagnosticReport: (context) => ipcRenderer.invoke('capture:diagnostic-report', context),
    startSystemAudioPreview: async () => {
      await invoke('start-system-audio-preview');
    },
    systemAudioPreviewLevel: async () => (await invoke('system-audio-preview-level')).level,
    stopSystemAudioPreview: async () => {
      await invoke('stop-system-audio-preview');
    },
    getSourcePreview: (request) => ipcRenderer.invoke('capture:source-preview', request),
    beginCameraSegment: (payload) => ipcRenderer.invoke('camera:begin-segment', payload),
    writeCameraSegment: (payload) => ipcRenderer.invoke('camera:write-segment', payload),
    finalizeCameraSegment: (payload) => ipcRenderer.invoke('camera:finalize-segment', payload),
    failCamera: (payload) => ipcRenderer.invoke('camera:fail', payload),
    beginMicrophoneSegment: (payload) => ipcRenderer.invoke('microphone:begin-segment', payload),
    writeMicrophoneSegment: (payload) => ipcRenderer.invoke('microphone:write-segment', payload),
    finalizeMicrophoneSegment: (payload) => ipcRenderer.invoke('microphone:finalize-segment', payload),
    failMicrophone: (payload) => ipcRenderer.invoke('microphone:fail', payload),
    beginSystemAudioSegment: (payload) => ipcRenderer.invoke('system-audio:begin-segment', payload),
    writeSystemAudioSegment: (payload) => ipcRenderer.invoke('system-audio:write-segment', payload),
    finalizeSystemAudioSegment: (payload) => ipcRenderer.invoke('system-audio:finalize-segment', payload),
    failSystemAudio: (payload) => ipcRenderer.invoke('system-audio:fail', payload),
    close: () => ipcRenderer.send('window:close'),
    quit: () => ipcRenderer.send('app:quit'),
    minimize: () => ipcRenderer.send('window:minimize'),
    toggleDevTools: () => ipcRenderer.send('window:toggle-devtools'),
    openDeveloperTools: () => ipcRenderer.invoke('developer:open-devtools'),
    openMascotLab: () => ipcRenderer.invoke('developer:open-mascot-lab'),
    updateTrayMenu: (labels) => ipcRenderer.send('tray:update-menu', labels),
    setNormalRecordingActive: (active) => ipcRenderer.send('recording:set-active', Boolean(active)),
    onTrayStopRecording: (listener) => {
      const callback = () => listener();
      ipcRenderer.on('tray:stop-recording', callback);
      return () => ipcRenderer.removeListener('tray:stop-recording', callback);
    },
    preparation: require('./preload-capture-preparation.cjs').capturePreparationApi(ipcRenderer),
    setWindowMode: (mode) => ipcRenderer.send('window:set-mode', mode),
    showHud: () => ipcRenderer.send('window:show-hud'),
    setShortcutCaptureActive: (active) => ipcRenderer.invoke('settings:shortcut-capture', active),
    getSettingsEditorContext: () => ipcRenderer.invoke('settings:editor-context'),
    runSettingsEditorAction: (action) => ipcRenderer.invoke('settings:editor-action', action),
    onSettingsEditorAction: (listener) => {
      const callback = (_event, request) => {
        if (
          !request ||
          !Number.isSafeInteger(request.id) ||
          !['recorder', 'webcam', 'devtools'].includes(request.action)
        )
          return;
        Promise.resolve()
          .then(() => listener(request.action))
          .then(
            () => ipcRenderer.send('settings:editor-action-result', { id: request.id }),
            (error) =>
              ipcRenderer.send('settings:editor-action-result', {
                id: request.id,
                error: String(error).slice(0, 2048),
              }),
          );
      };
      ipcRenderer.on('settings:editor-action', callback);
      return () => ipcRenderer.removeListener('settings:editor-action', callback);
    },
    openHudSettings: () => ipcRenderer.invoke('hud:open-settings'),
    openHudProjects: () => ipcRenderer.invoke('hud:open-projects'),
    notifyHudPanelReady: () => ipcRenderer.send('hud-panel:ready'),
    notifyHudPanelPrepared: () => ipcRenderer.send('hud-panel:prepared'),
    onHudPanelVisibility: (listener) => {
      const callback = (_event, visible) => listener(visible);
      ipcRenderer.on('hud-panel:visibility', callback);
      return () => ipcRenderer.removeListener('hud-panel:visibility', callback);
    },
    requestHudProject: (request) => ipcRenderer.invoke('hud-panel:open-project', request),
    onHudProjectRequested: (listener) => {
      const callback = (_event, request) => listener(request);
      ipcRenderer.on('hud:open-project', callback);
      return () => ipcRenderer.removeListener('hud:open-project', callback);
    },
    openEditor: (projectId, options) => ipcRenderer.invoke('editor:open', projectId, options),
    cancelEditorOpening: () => ipcRenderer.invoke('editor:cancel-opening'),
    openRecorderFromEditor: () => ipcRenderer.invoke('editor:open-recorder'),
    dismissRecorderLauncher: () => ipcRenderer.invoke('editor:dismiss-recorder'),
    setRecorderLauncherActive: (active) => ipcRenderer.send('editor:recorder-active', Boolean(active)),
    getEditorContext: () => ipcRenderer.invoke('editor:context'),
    notifyEditorReady: () => ipcRenderer.send('editor:ready'),
    reportEditorLoadingStage: (stage) => ipcRenderer.send('editor:loading-stage', stage),
    setEditorTitlebarTheme: (dark) => ipcRenderer.send('editor:titlebar-theme', Boolean(dark)),
    onEditorContext: (listener) => {
      const callback = (_event, context) => listener(context);
      ipcRenderer.on('editor:context', callback);
      return () => ipcRenderer.removeListener('editor:context', callback);
    },
    onEditorLoadingProgress: (listener) => {
      const callback = (_event, progress) => listener(progress);
      ipcRenderer.on('editor:loading-progress', callback);
      return () => ipcRenderer.removeListener('editor:loading-progress', callback);
    },
    onRecorderLauncherContext: (listener) => {
      const callback = (_event, context) => listener(context);
      ipcRenderer.on('editor:recorder-launcher', callback);
      return () => ipcRenderer.removeListener('editor:recorder-launcher', callback);
    },
    setPosition: (x, y) => ipcRenderer.send('window:setPosition', x, y),
    resizeHud: (edge, phase) => ipcRenderer.invoke('window:resize-hud', edge, phase),
    setSize: (width, height) => ipcRenderer.send('window:setSize', width, height),
    resizeHudPopover: (height) => ipcRenderer.invoke('window:resize-hud-popover', height),
    setSizeSmooth: (width, height) => ipcRenderer.send('window:setSizeSmooth', width, height),
    setWindowVisible: (visible) => ipcRenderer.send('window:set-visible', Boolean(visible)),
    onWindowVisibility: (listener) => {
      const callback = (_event, visible) => listener(visible);
      ipcRenderer.on('window:visibility', callback);
      ipcRenderer.send('window:observe-visibility');
      return () => ipcRenderer.removeListener('window:visibility', callback);
    },
    setInteractive: (value) => ipcRenderer.send('window:setInteractive', value),
    getSources: (types) => ipcRenderer.invoke('window:getSources', types),
    getDisplayBounds: (displayId) => ipcRenderer.invoke('screen:get-display-bounds', displayId),
    selectScreenRegion: (options) => ipcRenderer.invoke('screen-region:select', options),
    showScreenRegionOverlay: (options) => ipcRenderer.send('screen-region:show', options),
    hideScreenRegionOverlay: () => ipcRenderer.send('screen-region:hide'),
    onScreenRegionConfigure: (listener) => {
      const callback = (_event, options) => listener(options);
      ipcRenderer.on('screen-region:configure', callback);
      return () => ipcRenderer.removeListener('screen-region:configure', callback);
    },
    toggleRegionTeleprompter: (options) => ipcRenderer.invoke('screen-region:teleprompter', options),
    updateTeleprompterRegion: (options) => ipcRenderer.invoke('screen-region:teleprompter-region', options),
    notifyRegionMarkerReady: () => ipcRenderer.send('screen-region:marker-ready'),
    notifyScreenRegionReady: () => ipcRenderer.send('screen-region:ready'),
    notifyScreenRegionPreviewReady: (id, success) => ipcRenderer.send('screen-region:preview-ready', id, success),
    confirmScreenRegion: (region, recording) => ipcRenderer.send('screen-region:confirm', region, recording),
    updateScreenRegion: (region) => ipcRenderer.send('screen-region:update', region),
    cancelScreenRegion: () => ipcRenderer.send('screen-region:cancel'),
    getWindowBounds: () => ipcRenderer.invoke('window:bounds'),
    getPreferences: () => ipcRenderer.invoke('preferences:get'),
    getDirectories: () => ipcRenderer.invoke('directories:get'),
    chooseDirectory: (kind) => ipcRenderer.invoke('directories:choose', kind),
    selectDirectory: (request) => ipcRenderer.invoke('directories:select', request),
    updateBackgroundCatalog: (request) => ipcRenderer.invoke('preferences:background-catalog', request),
    updatePreferences: (patch) => ipcRenderer.invoke('preferences:update', patch),
    updatePreferencesBatch: (patches) => ipcRenderer.invoke('preferences:update-batch', patches),
    resetPreferences: (keys) => ipcRenderer.invoke('preferences:reset', keys),
    onPreferencesChanged: (listener) => {
      const callback = (_event, preferences) => listener(preferences);
      ipcRenderer.on('preferences:changed', callback);
      return () => ipcRenderer.removeListener('preferences:changed', callback);
    },
    onPreferenceShortcut: (listener) => {
      const callback = (_event, id) => listener(id);
      ipcRenderer.on('preferences:shortcut', callback);
      return () => ipcRenderer.removeListener('preferences:shortcut', callback);
    },
    onProjectLocationsChanged: (listener) => {
      const callback = () => listener();
      ipcRenderer.on('projects:locations-changed', callback);
      return () => ipcRenderer.removeListener('projects:locations-changed', callback);
    },
    captureScreenshot: (options) => ipcRenderer.invoke('screenshot:capture', options),
    createScreenshotFromCanvas: (input) => ipcRenderer.invoke('screenshot:create-from-canvas', input),
    getScreenshot: (id) => ipcRenderer.invoke('screenshot:get', id),
    listScreenshots: () => ipcRenderer.invoke('screenshot:list'),
    saveScreenshot: (id, state, history) => ipcRenderer.invoke('screenshot:save', { id, state, history }),
    saveScreenshotThumbnail: (id, input) => ipcRenderer.invoke('screenshot:save-thumbnail', { id, ...input }),
    openScreenshot: (id, options) => ipcRenderer.invoke('screenshot:open', id, options),
    exportScreenshot: (id, bytes, format, copy, fileName) =>
      ipcRenderer.invoke('screenshot:export', { id, bytes, format, copy, ...(fileName ? { fileName } : {}) }),
    getEditorPresets: (kind = 'video') =>
      ipcRenderer.invoke(`${kind === 'screenshot' ? 'screenshot-presets' : 'editor-presets'}:get`),
    createEditorPreset: (name, kind = 'video') =>
      ipcRenderer.invoke(`${kind === 'screenshot' ? 'screenshot-presets' : 'editor-presets'}:create`, name),
    renameEditorPreset: (id, name, kind = 'video') =>
      ipcRenderer.invoke(`${kind === 'screenshot' ? 'screenshot-presets' : 'editor-presets'}:rename`, {
        id,
        name,
      }),
    deleteEditorPreset: (id, kind = 'video') =>
      ipcRenderer.invoke(`${kind === 'screenshot' ? 'screenshot-presets' : 'editor-presets'}:delete`, id),
    selectEditorPreset: (id, kind = 'video') =>
      ipcRenderer.invoke(`${kind === 'screenshot' ? 'screenshot-presets' : 'editor-presets'}:select`, id),
    updateEditorPreset: (id, settings, kind = 'video') =>
      ipcRenderer.invoke(`${kind === 'screenshot' ? 'screenshot-presets' : 'editor-presets'}:update`, {
        id,
        settings,
      }),
    updateActiveEditorPreset: (settings, kind = 'video') =>
      ipcRenderer.invoke(`${kind === 'screenshot' ? 'screenshot-presets' : 'editor-presets'}:update-active`, settings),
    onEditorPresetsChanged: (listener, kind = 'video') => {
      const callback = (_event, document) => listener(document);
      ipcRenderer.on(`${kind === 'screenshot' ? 'screenshot-presets' : 'editor-presets'}:changed`, callback);
      return () =>
        ipcRenderer.removeListener(
          `${kind === 'screenshot' ? 'screenshot-presets' : 'editor-presets'}:changed`,
          callback,
        );
    },
    openQuickSnipEditor: () => ipcRenderer.invoke('quick-snip:open-editor'),
    getQuickSnipRenderTask: () => ipcRenderer.invoke('quick-snip:render-task'),
    saveQuickSnipRenderState: (id, state) => ipcRenderer.invoke('quick-snip:render-state', { id, state }),
    reportQuickSnipRender: (report) => ipcRenderer.invoke('quick-snip:render-report', report),
    onQuickSnipRenderTask: (listener) => {
      const callback = (_event, task) => listener(task);
      ipcRenderer.on('quick-snip:render-task', callback);
      return () => ipcRenderer.removeListener('quick-snip:render-task', callback);
    },
    quickSnipFromHud: (options) => ipcRenderer.invoke('quick-snip:from-hud', options),
    quickSnipToggle: () => ipcRenderer.invoke('quick-snip:toggle'),
    selectQuickSnipSource: (target) => ipcRenderer.invoke('quick-snip:select-source', target),
    toggleQuickSnipSettings: (anchor) => ipcRenderer.invoke('quick-snip:settings', anchor),
    selectQuickSnipDevice: (id) => ipcRenderer.send('quick-snip:device-select', id),
    onQuickSnipSettingsVisibility: (listener) => {
      const callback = (_event, open) => listener(open);
      ipcRenderer.on('quick-snip:settings-visibility', callback);
      return () => ipcRenderer.removeListener('quick-snip:settings-visibility', callback);
    },
    onQuickSnipSettingsContent: (listener) => {
      const callback = (_event, content) => listener(content);
      ipcRenderer.on('quick-snip:settings-content', callback);
      return () => ipcRenderer.removeListener('quick-snip:settings-content', callback);
    },
    dismissQuickSnipSettings: () => ipcRenderer.send('quick-snip:settings-dismiss'),
    fitQuickSnipSettings: (height) => ipcRenderer.send('quick-snip:settings-fit', height),
    notifyQuickSnipSettingsReady: () => ipcRenderer.send('quick-snip:settings-ready'),
    notifyQuickSnipCropReady: () => ipcRenderer.send('quick-snip:crop-ready'),
    notifyQuickSnipCropIdle: () => ipcRenderer.send('quick-snip:crop-idle'),
    quickSnipStart: (overrides = {}) => ipcRenderer.invoke('quick-snip:start', overrides),
    configureQuickSnip: (overrides = {}) => ipcRenderer.invoke('quick-snip:configure', overrides),
    chooseQuickSnipDevice: (request) => ipcRenderer.invoke('quick-snip:choose-device', request),
    quickSnipStop: () => ipcRenderer.invoke('quick-snip:stop'),
    quickSnipCancel: () => ipcRenderer.invoke('quick-snip:cancel'),
    getQuickSnipState: () => ipcRenderer.invoke('quick-snip:state'),
    reportQuickSnip: (event) => ipcRenderer.invoke('quick-snip:report', event),
    copyQuickSnipFile: (file) => ipcRenderer.invoke('quick-snip:copy-file', file),
    setQuickSnipStatusInteractive: (interactive) =>
      ipcRenderer.send('quick-snip:status-interactive', Boolean(interactive)),
    dismissQuickSnipStatus: () => ipcRenderer.send('quick-snip:status-dismiss'),
    notifyQuickSnipStatusReady: () => ipcRenderer.send('quick-snip:status-ready'),
    onQuickSnipConfigure: (listener) => {
      const callback = (_event, configuration) => listener(configuration);
      ipcRenderer.on('quick-snip:configure', callback);
      return () => ipcRenderer.removeListener('quick-snip:configure', callback);
    },
    onQuickSnipCommand: (listener) => {
      const callback = (_event, command) => listener(command);
      ipcRenderer.on('quick-snip:command', callback);
      return () => ipcRenderer.removeListener('quick-snip:command', callback);
    },
    onQuickSnipStatusBlur: (listener) => {
      const callback = () => listener();
      ipcRenderer.on('quick-snip:status-blur', callback);
      return () => ipcRenderer.removeListener('quick-snip:status-blur', callback);
    },
    onQuickSnipStatus: (listener) => {
      const callback = (_event, status) => listener(status);
      ipcRenderer.on('quick-snip:status', callback);
      return () => ipcRenderer.removeListener('quick-snip:status', callback);
    },
    onQuickSnipState: (listener) => {
      const callback = (_event, status) => listener(status);
      ipcRenderer.on('quick-snip:state-changed', callback);
      return () => ipcRenderer.removeListener('quick-snip:state-changed', callback);
    },
    showTeleprompter: () => ipcRenderer.send('teleprompter:show'),
    hideTeleprompter: () => ipcRenderer.send('teleprompter:hide'),
    resizeTeleprompter: (size) => ipcRenderer.invoke('teleprompter:resize', size),
    toggleTeleprompterVisibility: () => ipcRenderer.send('teleprompter:toggle-visibility'),
    setTeleprompterSession: (context) => ipcRenderer.send('teleprompter:set-session', context),
    getTeleprompterCaptureHiding: () => ipcRenderer.invoke('teleprompter:capture-hiding'),
    enableTeleprompterCaptureHiding: () => ipcRenderer.invoke('teleprompter:enable-capture-hiding'),
    getTeleprompterResumeState: () => ipcRenderer.invoke('teleprompter:resume-state'),
    onTeleprompterSuspend: (listener) => {
      const callback = (_event, id) => listener(id);
      ipcRenderer.on('teleprompter:suspend', callback);
      return () => ipcRenderer.removeListener('teleprompter:suspend', callback);
    },
    acknowledgeTeleprompterSuspend: (id, state) => ipcRenderer.send('teleprompter:suspended', id, state),
    notifyTeleprompterReady: () => ipcRenderer.send('teleprompter:ready'),
    onTeleprompterShortcut: (listener) => {
      const callback = (_event, id) => listener(id);
      ipcRenderer.on('teleprompter:shortcut', callback);
      return () => ipcRenderer.removeListener('teleprompter:shortcut', callback);
    },
    onTeleprompterSession: (listener) => {
      const callback = (_event, context) => listener(context);
      ipcRenderer.on('teleprompter:session', callback);
      return () => ipcRenderer.removeListener('teleprompter:session', callback);
    },
    onTeleprompterVisibility: (listener) => {
      const callback = (_event, visible) => listener(Boolean(visible));
      ipcRenderer.on('teleprompter:visibility', callback);
      return () => ipcRenderer.removeListener('teleprompter:visibility', callback);
    },
    saveSessionTeleprompter: (projectId, sessionId, document) =>
      ipcRenderer.invoke('teleprompter:save-session', {
        projectId,
        sessionId,
        document,
      }),
    getSessionTeleprompter: (projectId, sessionId) =>
      ipcRenderer.invoke('teleprompter:get-session', { projectId, sessionId }),
    setCountdown: (seconds) => ipcRenderer.invoke('countdown:set', seconds),
    notifyCountdownReady: () => ipcRenderer.send('countdown:ready'),
    cancelCountdown: () => ipcRenderer.send('countdown:cancel'),
    setCountdownInteractive: (interactive) => ipcRenderer.send('countdown:interactive', interactive),
    onCountdownCancelled: (listener) => {
      const callback = () => listener();
      ipcRenderer.on('countdown:cancelled', callback);
      return () => ipcRenderer.removeListener('countdown:cancelled', callback);
    },
    prepareRecordingSurface: () => ipcRenderer.invoke('recording-surface:prepare'),
    onCountdown: (listener) => {
      const callback = (_event, seconds) => listener(seconds);
      ipcRenderer.on('countdown:state', callback);
      return () => ipcRenderer.removeListener('countdown:state', callback);
    },
    listProjects: () => ipcRenderer.invoke('projects:list'),
    listProjectsPage: (request = {}) => ipcRenderer.invoke('projects:list-page', request),
    getProject: (projectId) => ipcRenderer.invoke('projects:get', { projectId }),
    projectMediaUrl: (source) => ipcRenderer.invoke('projects:media-url', { source }),
    getProjectEditorData: (projectId) => ipcRenderer.invoke('projects:editor-data', { projectId }),
    getProjectEditorState: (projectId) => ipcRenderer.invoke('projects:editor-state', { projectId }),
    saveProjectEditorState: (projectId, state) =>
      ipcRenderer.invoke('projects:save-editor-state', { projectId, state }),
    pickProjectMedia: (projectId, kind) => ipcRenderer.invoke('projects:pick-media', { projectId, kind }),
    pasteProjectClipboardImage: (projectId) => ipcRenderer.invoke('projects:paste-clipboard-image', { projectId }),
    importDemoWebcamMedia: (projectId) => ipcRenderer.invoke('projects:import-demo-webcam', { projectId }),
    pickScreenshotImage: (id) => ipcRenderer.invoke('screenshot:pick-image', id),
    pasteScreenshotClipboardImage: (id) => ipcRenderer.invoke('screenshot:paste-clipboard-image', id),
    discardScreenshotImage: (id, source) => ipcRenderer.invoke('screenshot:discard-image', { id, source }),
    importDroppedProjectMedia: (projectId, file, kind) => {
      let source;
      try {
        source = webUtils.getPathForFile(file);
      } catch {
        return Promise.reject(new Error('Fichier déposé invalide'));
      }
      if (!source) return Promise.reject(new Error('Le fichier déposé ne provient pas du système de fichiers'));
      return ipcRenderer.invoke('projects:import-dropped-media', {
        projectId,
        source,
        kind,
      });
    },
    beginProjectVoiceover: (payload) => ipcRenderer.invoke('projects:voiceover-begin', payload),
    writeProjectVoiceoverChunk: (payload) => ipcRenderer.invoke('projects:voiceover-write', payload),
    finalizeProjectVoiceover: (payload) => ipcRenderer.invoke('projects:voiceover-finalize', payload),
    abortProjectVoiceover: (recordingId) => ipcRenderer.invoke('projects:voiceover-abort', { recordingId }),
    listBackgroundLibrary: () => ipcRenderer.invoke('background-library:list'),
    pickBackgroundLibraryMedia: (kind = 'media') => ipcRenderer.invoke('background-library:pick-import', { kind }),
    onBackgroundLibraryChanged: (listener) => {
      const callback = () => listener();
      ipcRenderer.on('background-library:changed', callback);
      return () => ipcRenderer.removeListener('background-library:changed', callback);
    },
    listImportedFonts: () => ipcRenderer.invoke('font-library:list'),
    pickImportedFont: () => ipcRenderer.invoke('font-library:pick-import'),
    onFontLibraryChanged: (listener) => {
      const callback = () => listener();
      ipcRenderer.on('font-library:changed', callback);
      return () => ipcRenderer.removeListener('font-library:changed', callback);
    },
    listCursorPacks: () => ipcRenderer.invoke('cursor-packs:list'),
    pickCursorPackImport: () => ipcRenderer.invoke('cursor-packs:pick-import'),
    onCursorPacksChanged: (listener) => {
      const callback = () => listener();
      ipcRenderer.on('cursor-packs:changed', callback);
      return () => ipcRenderer.removeListener('cursor-packs:changed', callback);
    },
    openCursorPackDiscovery: () => ipcRenderer.invoke('cursor-packs:open-discovery'),
    createProject: (options = {}) => ipcRenderer.invoke('projects:create', options),
    renameProject: (projectId, name, mode) => ipcRenderer.invoke('projects:rename', { projectId, name, mode }),
    saveProjectThumbnail: (projectId, dataUrl) => ipcRenderer.invoke('projects:save-thumbnail', { projectId, dataUrl }),
    deleteProject: (projectId, mode) => ipcRenderer.invoke('projects:delete', { projectId, mode }),
    revealProject: (projectId, mode) => ipcRenderer.invoke('projects:reveal', { projectId, mode }),
    whisperModels: () => ipcRenderer.invoke('whisper:models'),
    exportTranscript: (request) => ipcRenderer.invoke('captions:export-transcript', request),
    downloadWhisperModel: (modelId) => ipcRenderer.invoke('whisper:download', { modelId }),
    deleteWhisperModel: (modelId) => ipcRenderer.invoke('whisper:delete', { modelId }),
    onWhisperProgress: (listener) => {
      const callback = (_event, progress) => listener(progress);
      ipcRenderer.on('whisper:progress', callback);
      return () => ipcRenderer.removeListener('whisper:progress', callback);
    },
    configureCameraOverlay: (state) => ipcRenderer.send('camera-overlay:configure', state),
    setCameraOverlayActive: (active) => ipcRenderer.send('camera-overlay:set-active', Boolean(active)),
    resetCameraOverlayPlacement: () => ipcRenderer.send('camera-overlay:reset-placement'),
    getCameraOverlayState: () => ipcRenderer.invoke('camera-overlay:state'),
    onCameraOverlayState: (listener) => {
      const callback = (_event, state) => listener(state);
      ipcRenderer.on('camera-overlay:state', callback);
      return () => ipcRenderer.removeListener('camera-overlay:state', callback);
    },
    onCameraOverlayHover: (listener) => {
      const callback = (_event, hovered) => listener(hovered);
      ipcRenderer.on('camera-overlay:hover', callback);
      return () => ipcRenderer.removeListener('camera-overlay:hover', callback);
    },
    controlCameraOverlayRecording: (control) => ipcRenderer.invoke('camera-overlay:recording-control', control),
    onCameraOverlayRecordingCommand: (listener) => {
      const callback = (_event, command) => listener(command);
      ipcRenderer.on('camera-overlay:recording-command', callback);
      return () => ipcRenderer.removeListener('camera-overlay:recording-command', callback);
    },
    completeCameraOverlayRecordingCommand: (result) => ipcRenderer.send('camera-overlay:recording-result', result),
    notifyCameraOverlayReady: () => ipcRenderer.send('camera-overlay:renderer-ready'),
    reportCameraRecordingFailure: (failure) => ipcRenderer.send('camera-overlay:recording-failure', failure),
    onCameraRecordingFailure: (listener) => {
      const callback = (_event, failure) => listener(failure);
      ipcRenderer.on('camera-overlay:recording-failure', callback);
      return () => ipcRenderer.removeListener('camera-overlay:recording-failure', callback);
    },
    onCameraShadow: (listener) => {
      const callback = (_event, state) => listener(state);
      ipcRenderer.on('camera-shadow:state', callback);
      return () => ipcRenderer.removeListener('camera-shadow:state', callback);
    },
    beginExport: (options) => ipcRenderer.invoke('export:begin', options),
    writeExportChunk: (payload) => ipcRenderer.invoke('export:write', payload),
    finalizeExport: (jobId) => ipcRenderer.invoke('export:finalize', { jobId }),
    abortExport: (jobId) => ipcRenderer.invoke('export:abort', { jobId }),
    renderLinuxFfmpegExport: (jobId, request, bitrate) =>
      ipcRenderer.invoke('export:ffmpeg', { jobId, request, bitrate }),
    onFfmpegExportProgress: (callback) => {
      const listener = (_event, payload) => callback(payload);
      ipcRenderer.on('export:ffmpeg-progress', listener);
      return () => ipcRenderer.removeListener('export:ffmpeg-progress', listener);
    },
    openFile: (path) => ipcRenderer.invoke('export:open-file', { path }),
    showItemInFolder: (path) => ipcRenderer.invoke('export:show-in-folder', { path }),
    getUpdateState: () => ipcRenderer.invoke('app-update:get-state'),
    checkForUpdates: () => ipcRenderer.invoke('app-update:check'),
    downloadUpdate: () => ipcRenderer.invoke('app-update:download'),
    quitAndInstallUpdate: () => ipcRenderer.invoke('app-update:quit-and-install'),
    openUpdateChangelog: () => ipcRenderer.invoke('app-update:open-changelog'),
    openDiscordInvite: () => ipcRenderer.invoke('community:open-discord'),
    openGithubRepository: () => ipcRenderer.invoke('community:open-github'),
    getGitHubStars: () => ipcRenderer.invoke('community:get-github-stars'),
    openOnboarding: () => ipcRenderer.invoke('onboarding:open'),
    closeOnboarding: () => ipcRenderer.invoke('onboarding:close'),
    completeOnboarding: () => ipcRenderer.invoke('onboarding:complete'),
    onUpdateState: (listener) => {
      const callback = (_event, state) => listener(state);
      ipcRenderer.on('app-update:state', callback);
      return () => ipcRenderer.removeListener('app-update:state', callback);
    },
  }),
);
