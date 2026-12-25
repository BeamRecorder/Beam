import { useRegionRecordingSettings } from './region/useRegionRecordingSettings';
import { restoreHudDevices } from './hud-devices';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { capture } from '../../api/capture';
import { rememberCaptureCatalog } from '../../api/capture-diagnostics';
import { listBrowserCameras } from '~/api/camera-recorder';
import { listBrowserMicrophones } from '~/api/microphone-recorder';
import { systemAudioSource } from '~/api/system-audio-recorder';
import type { CaptureCatalog, CaptureSource } from '../../api/types/capture-api';
import type { ScreenRegion } from '../../api/types/screen-region';
import type { HudPanel } from '~/api/types/hud-panel';
import { canonicalMacWindowSourceId, matchScreenPreview } from './source-preview';
import { useTranslate } from '~/i18n/useTranslate';
import { useAudioLevelMeter } from './audio/useAudioLevelMeter';
import type { RecordingBarVisibility } from './recorder/recording-types';
import { useInteractionAccess } from './interactions/useInteractionAccess';
import { useHudCaptureActions } from './useHudCaptureActions';
import { previewSelectionCountdown } from './source-picker/development-countdown';
import { useNativeSystemAudioPreview } from './recorder/useNativeSystemAudioPreview';
import { useHudIssues } from './useHudIssues';
import { useHudCaptureMode } from './useHudCaptureMode';
import { useHudPreviewVisibility } from './useHudPreviewVisibility';
import { useCaptureSourcePreviews } from './useCaptureSourcePreviews';
import { useHudWindow } from './useHudWindow';
import type { HudProps, HudEmit, SavedDevices } from './hud-state-types';
import type { PreferenceSettings } from '~/api/types/capture-api';

export function useHudState(props: HudProps, emit: HudEmit) {
  const { t } = useTranslate('HUD');
  const { t: tPrefs } = useTranslate('HudPreferences');
  const desktopPlatform = window.capture?.platform ?? 'unknown';

  let savedDevices: SavedDevices | null = null;

  // Window state
  const activeTab = ref<'screen' | 'window'>('screen');
  const isRecording = ref(false);
  const isBusy = ref(!props.embedded);
  const errorMessage = ref('');
  const shownError = computed(() => props.externalError || errorMessage.value);
  const sources = ref<CaptureSource[]>([]);
  const sourceDiscoveryCompleted = ref(false);

  // Preference settings
  const countdownSeconds = ref(3); // 0 for Off, 3, 5, 10
  const recordingBarVisibility = ref<RecordingBarVisibility>('always');
  watch(recordingBarVisibility, (value) => void capture.updatePreferences({ recordingBar: { visibility: value } }));
  const interactionAccess = useInteractionAccess(desktopPlatform);
  const captureCatalog = ref<CaptureCatalog | null>(null);
  const { captureMode, hydrateMode, modeShortcut, captureWithMode, prepareCapture, startAutomatically } =
    useHudCaptureMode(
      isBusy,
      errorMessage,
      props.embedded,
      () => Boolean(props.recorderLauncherContext),
      props.prepareRecording,
    );
  const selectedCameraId = ref('off');
  const { hudIssues, authorizeInteractionAccess, handleHudIssueAction } = useHudIssues(
    captureCatalog,
    shownError,
    interactionAccess,
    selectedCameraId,
  );

  const selectedSourceId = ref<string | null>(null);

  // Sources lists (Camera / Microphone)
  const cameraOptions = computed(() => [
    ...sources.value
      .filter((source) => source.kind === 'camera')
      .map((source) => ({ value: source.id, label: source.label })),
    { value: 'off', label: t('cameraOff') },
  ]);

  const micOptions = computed(() => [
    ...sources.value
      .filter((source) => source.kind === 'microphone')
      .map((source) => ({ value: source.id, label: source.label })),
    { value: 'no-audio', label: t('noMicrophone') },
  ]);
  const selectedMicId = ref('no-audio');
  const isTeleprompterVisible = ref(false);
  const selectedScreenId = ref<string | null>(null);
  const { loadPreviews, screenPreviews, screenPreviewsLoading, windowPreviews, windowPreviewsLoading } =
    useCaptureSourcePreviews({
      platform: desktopPlatform,
      sources,
      catalog: captureCatalog,
      selectedScreenId,
      selectedWindowId: selectedSourceId,
      recorderLauncherContext: () => props.recorderLauncherContext,
    });
  const systemAudioMode = ref<'on' | 'off'>('off');
  const regionSettings = useRegionRecordingSettings({
    cameraId: selectedCameraId,
    microphoneId: selectedMicId,
    systemAudioMode,
    countdownSeconds,
    error: errorMessage,
    startAutomatically,
  });

  const isMicEnabled = computed(() => selectedMicId.value !== 'no-audio');
  const previewVisible = useHudPreviewVisibility(props.embedded);
  const { level: micLevel } = useAudioLevelMeter(
    computed(() => previewVisible.value && !props.embedded && captureMode.value !== 'screenshot' && isMicEnabled.value),
    selectedMicId,
  );
  const { level: systemAudioLevel } = useNativeSystemAudioPreview(
    computed(
      () =>
        previewVisible.value &&
        captureMode.value !== 'screenshot' &&
        desktopPlatform === 'linux' &&
        !props.embedded &&
        systemAudioMode.value === 'on' &&
        !isRecording.value &&
        !isBusy.value,
    ),
  );

  watch([selectedCameraId, selectedMicId, systemAudioMode], () => {
    if (props.embedded) return;
    void capture.updatePreferences({
      devices: { cameraId: selectedCameraId.value, micId: selectedMicId.value, systemAudioMode: systemAudioMode.value },
    });
  });
  watch(
    [selectedCameraId, captureMode],
    () => {
      if (props.embedded || captureMode.value === 'screenshot') return;
      // The overlay owns the stream and handles access errors. A second
      // getUserMedia validation competes for the same camera on Windows.
      capture.configureCameraOverlay({ cameraId: selectedCameraId.value });
    },
    { immediate: true },
  );
  const displaySources = computed(() => sources.value.filter((source) => source.kind === 'display'));
  const selectedScreen = computed(() => sources.value.find((source) => source.id === selectedScreenId.value) ?? null);
  const hasSelectedCaptureSource = computed(() => {
    if (activeTab.value === 'screen') return selectedScreen.value !== null;
    return (
      windowPreviews.value.some((preview) => preview.id === selectedSourceId.value) ||
      sources.value.some((source) => source.kind === 'window' && source.id === selectedSourceId.value)
    );
  });
  const selectedScreenPreview = computed(() => {
    const source = selectedScreen.value;
    if (!source) return null;
    return matchScreenPreview(source, displaySources.value, screenPreviews.value);
  });
  const {
    resetRegion,
    selectedScreenRegion,
    selectedScreenOverlay,
    savedScreenRegion,
    selectedScreenBounds,
    isRegionSelectionLeaving,
    isRegionSelectionEntering,
    isRegionConfirmationAnimating,
    activeDropdowns,
    updateWindowSize,
    hudHeight,
    handleDropdownToggle,
    selectScreenRegion,
  } = useHudWindow({
    props,
    activeTab,
    isBusy,
    isRecording,
    errorMessage,
    selectedScreen,
    selectedScreenId,
    selectedScreenPreview,
    loadPreviews: (kind) => loadPreviews(kind),
    captureMode: () => captureMode.value,
    regionRecording: regionSettings.snapshot,
    applyRegionRecording: regionSettings.apply,
  });
  const systemAudioOptions = computed(() => [
    { value: 'on', label: t('systemAudio') },
    { value: 'off', label: t('noSystemAudio') },
  ]);

  const recordingTime = ref('00:00');

  watch(
    () => props.recorderLauncherContext,
    (context) => {
      if (!context) return;
      activeTab.value = context.preferredKind;
      errorMessage.value = '';
      selectedSourceId.value =
        desktopPlatform === 'linux'
          ? (sources.value.find((source) => source.kind === 'window' && source.selectionMode === 'portal')?.id ?? null)
          : desktopPlatform === 'darwin'
            ? canonicalMacWindowSourceId(context.preferredSourceId)
            : context.preferredSourceId;
      if (sourceDiscoveryCompleted.value && desktopPlatform !== 'linux') void loadPreviews('window', true);
    },
    { immediate: true },
  );
  // Control functions
  const toggleRecording = async () => {
    if (isBusy.value) return;
    // Recording ownership lives in App.vue.  The HUD only collects configuration.
    if (!isRecording.value) {
      if (sourceDiscoveryCompleted.value && !hasSelectedCaptureSource.value) {
        errorMessage.value = activeTab.value === 'screen' ? t('noScreensDetected') : t('noWindowsDetected');
        return;
      }
      let screenId: string | undefined;
      if (activeTab.value === 'screen') screenId = selectedScreenId.value ?? undefined;
      else if (selectedSourceId.value) {
        // Keep Electron's complete source id (usually `window:<hwnd>:<display>`).
        // The main process canonicalizes it for the platform-specific Rust backend.
        screenId = selectedSourceId.value;
      }
      await captureWithMode(
        {
          screenKind: activeTab.value === 'window' ? 'window' : 'display',
          screenId,
          cameraId: selectedCameraId.value,
          microphoneId: selectedMicId.value,
          systemAudio: systemAudioMode.value === 'on',
          targetFps: 60,
          countdownSeconds: countdownSeconds.value,
          hideTaskbar: regionSettings.hideTaskbar.value,
          hideDesktopIcons: regionSettings.hideDesktopIcons.value,
          showRealCursor: regionSettings.showRealCursor.value,
          recordingBarVisibility: recordingBarVisibility.value,
          recordInteractions: interactionAccess.recordingRequested.value,
          region: activeTab.value === 'screen' && selectedScreenRegion.value ? { ...selectedScreenRegion.value } : null,
          regionOverlay:
            activeTab.value === 'screen' && selectedScreenOverlay.value
              ? {
                  bounds: { ...selectedScreenOverlay.value.bounds },
                  region: selectedScreenOverlay.value.region ? { ...selectedScreenOverlay.value.region } : null,
                }
              : null,
        },
        (configuration) => emit('start-recording', configuration),
        regionSettings.apply,
      );
      return;
    }
    emit('stop-recording');
  };

  const discoverSources = async () => {
    isBusy.value = true;
    errorMessage.value = '';
    sourceDiscoveryCompleted.value = false;
    try {
      const browserDevices = Promise.all([listBrowserMicrophones(), listBrowserCameras()]).then(
        ([microphones, cameras]) => {
          sources.value = [
            ...sources.value.filter((source) => source.kind !== 'camera' && source.kind !== 'microphone'),
            ...cameras,
            ...microphones,
          ];
          restoreBrowserDevices();
        },
      );
      const nativeSources = capture.discover().then((catalog) => {
        captureCatalog.value = catalog;
        rememberCaptureCatalog(catalog);
        sources.value = [
          ...(Array.isArray(catalog.sources) ? catalog.sources : []),
          ...sources.value.filter((source) => source.kind === 'camera' || source.kind === 'microphone'),
          systemAudioSource(),
        ];
        sourceDiscoveryCompleted.value = true;
        selectDefaultScreen();
      });
      const results = await Promise.allSettled([browserDevices, nativeSources]);
      const failure = results.find((result) => result.status === 'rejected');
      if (failure?.status === 'rejected') throw failure.reason;
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : String(error);
    } finally {
      isBusy.value = false;
    }
  };

  const restoreBrowserDevices = () => {
    const restored = restoreHudDevices(savedDevices, sources.value);
    selectedCameraId.value = restored.cameraId;
    selectedMicId.value = restored.micId;
    systemAudioMode.value = restored.systemAudioMode;
  };

  const selectDefaultScreen = () => {
    selectedScreenId.value =
      sources.value.find((source) => source.kind === 'display' && source.isDefault)?.id ??
      sources.value.find((source) => source.kind === 'display')?.id ??
      null;
    selectedSourceId.value =
      sources.value.find((source) => source.kind === 'window' && source.selectionMode === 'portal' && source.isDefault)
        ?.id ??
      sources.value.find((source) => source.kind === 'window' && source.selectionMode === 'portal')?.id ??
      selectedSourceId.value;
  };

  let unsubscribePreferences: (() => void) | null = null;
  const syncRecordingPreferences = (preferences: PreferenceSettings) => {
    regionSettings.hydrate(preferences);
    recordingBarVisibility.value = preferences.recordingBar.visibility;
    interactionAccess.hydrate(preferences);
    if (sourceDiscoveryCompleted.value) void interactionAccess.refresh();
  };
  let unsubscribeShortcut: (() => void) | null = null;
  let unsubscribeTeleprompterVisibility: (() => void) | null = null;
  let disposed = false;
  let unsubscribeCameraOverlayState: (() => void) | null = null;
  const handleLauncherKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !props.recorderLauncherContext || activeDropdowns.value > 0) return;
    event.preventDefault();
    emit('dismiss-launcher');
  };

  const toggleTeleprompter = () => {
    if (props.embedded) return;
    isTeleprompterVisible.value = !isTeleprompterVisible.value;
    if (isTeleprompterVisible.value) capture.showTeleprompter();
    else capture.hideTeleprompter();
  };

  onMounted(async () => {
    window.addEventListener('keydown', handleLauncherKeydown);
    if (props.embedded) return;
    unsubscribeCameraOverlayState = capture.onCameraOverlayState((state) => {
      if (state.cameraId !== 'off' || selectedCameraId.value === 'off') return;
      selectedCameraId.value = 'off';
      errorMessage.value = 'The selected camera could not produce a usable video stream.';
    });
    const preferences = await capture.getPreferences();
    if (disposed) return;
    hydrateMode(preferences);
    savedDevices = preferences.devices as unknown as SavedDevices;
    const savedRegion = preferences.extras?.screenRegion;
    if (savedRegion && typeof savedRegion === 'object') {
      const candidate = savedRegion as Partial<ScreenRegion>;
      if (
        [candidate.x, candidate.y, candidate.width, candidate.height].every(
          (value) => typeof value === 'number' && Number.isFinite(value),
        ) &&
        candidate.x! >= 0 &&
        candidate.y! >= 0 &&
        candidate.width! > 0 &&
        candidate.height! > 0 &&
        candidate.x! + candidate.width! <= 1 &&
        candidate.y! + candidate.height! <= 1
      ) {
        savedScreenRegion.value = {
          x: candidate.x!,
          y: candidate.y!,
          width: candidate.width!,
          height: candidate.height!,
        };
      }
    }
    syncRecordingPreferences(preferences);
    unsubscribePreferences = capture.onPreferencesChanged(syncRecordingPreferences);
    if (!props.embedded) updateWindowSize();
    unsubscribeShortcut = capture.onPreferenceShortcut((actionId: string) => {
      if (actionId === 'hud.startStopRecording' && !captureActions.choosingSource.value) {
        void toggleRecording();
      }
    });
    unsubscribeTeleprompterVisibility = capture.onTeleprompterVisibility((visible) => {
      isTeleprompterVisible.value = visible;
    });

    await Promise.all([discoverSources(), interactionAccess.refresh()]);
    if (disposed) return;
    void loadPreviews(activeTab.value);
  });

  onBeforeUnmount(() => {
    disposed = true;
    window.removeEventListener('keydown', handleLauncherKeydown);
    unsubscribePreferences?.();
    unsubscribeCameraOverlayState?.();
    unsubscribeShortcut?.();
    unsubscribeTeleprompterVisibility?.();
  });

  const closeApp = () => {
    if (props.embedded) return;
    if (props.recorderLauncherContext) return emit('dismiss-launcher');
    capture.close();
  };

  const minimizeApp = () => {
    if (props.embedded) return;
    if (props.recorderLauncherContext) return emit('dismiss-launcher');
    document.body.classList.add('app-minimizing');
    setTimeout(() => {
      capture.minimize();
      document.body.classList.remove('app-minimizing');
    }, 160);
  };

  const openPanel = async (panel: HudPanel) => {
    if (props.embedded) return;
    try {
      if (panel === 'settings') await capture.openHudSettings();
      else if (panel === 'projects') await capture.openHudProjects();
    } catch (reason) {
      errorMessage.value = reason instanceof Error ? reason.message : String(reason);
    }
  };
  const captureActions = useHudCaptureActions({
    platform: desktopPlatform,
    developmentSources: capture.devCrossplatform,
    selectSource: async (kind) => {
      const selection = await capture.selectCaptureSource(kind);
      if (selection && !selection.development && !sources.value.some((source) => source.id === selection.id)) {
        sources.value.push({
          id: selection.id,
          kind: selection.kind === 'screen' ? 'display' : 'window',
          label: selection.source.name,
          isDefault: false,
          displayId: selection.source.displayId,
        });
      }
      return selection;
    },
    previewSelection: () =>
      previewSelectionCountdown(countdownSeconds.value, prepareCapture, regionSettings.snapshot()),
    blocked: computed(
      () => isBusy.value || isRecording.value || props.preparingEditor || interactionAccess.requesting.value,
    ),
    activeTab,
    selectedScreenId,
    selectedSourceId,
    resetRegion,
    selectRegion: selectScreenRegion,
    start: toggleRecording,
  });

  return {
    captureMode,
    modeShortcut,
    t,
    tPrefs,
    desktopPlatform,
    activeTab,
    isRecording,
    isBusy,
    errorMessage,
    sources,
    sourceDiscoveryCompleted,
    countdownSeconds,
    recordingBarVisibility,
    interactionAccess,
    hudIssues,
    windowPreviews,
    screenPreviews,
    windowPreviewsLoading,
    screenPreviewsLoading,
    selectedSourceId,
    cameraOptions,
    selectedCameraId,
    micOptions,
    selectedMicId,
    isTeleprompterVisible,
    selectedScreenId,
    systemAudioMode,
    micLevel,
    systemAudioLevel,
    displaySources,
    hasSelectedCaptureSource,
    selectedScreenBounds,
    selectedScreenRegion,
    isRegionSelectionLeaving,
    isRegionSelectionEntering,
    isRegionConfirmationAnimating,
    activeDropdowns,
    hudHeight,
    handleDropdownToggle,
    selectScreenRegion,
    systemAudioOptions,
    recordingTime,
    authorizeInteractionAccess,
    handleHudIssueAction,
    toggleRecording,
    toggleTeleprompter,
    closeApp,
    minimizeApp,
    openPanel,
    ...captureActions,
    discoverSources,
    loadPreviews,
  };
}
