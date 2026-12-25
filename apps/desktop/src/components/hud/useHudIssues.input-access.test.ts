import { computed, defineComponent, h, nextTick, ref, type Ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CaptureCatalog,
  InputAccessStatus,
  LinuxCaptureDiagnostics,
  PreferenceSettings,
} from '~/api/types/capture-api';
import type { InteractionAccessViewState } from './interactions/interaction-access-types';
import type { useInteractionAccess } from './interactions/useInteractionAccess';
import { useHudIssues } from './useHudIssues';

const capture = vi.hoisted(() => ({
  platform: 'linux',
  getCaptureHiding: vi.fn(),
  enableCaptureHiding: vi.fn(),
}));
vi.mock('~/api/capture', () => ({ capture }));
vi.mock('~/i18n/useTranslate', () => ({
  useTranslate: () => ({ t: (key: string) => key }),
}));

const accessFailure: InputAccessStatus = {
  state: 'unavailable',
  canRequest: true,
  clicks: false,
  shortcuts: false,
  recordsText: false,
  error: {
    code: 'input-broker-start-failed',
    message: 'The protected input broker failed to start.',
  },
};

const available: InputAccessStatus = {
  state: 'available',
  canRequest: false,
  clicks: true,
  shortcuts: true,
  recordsText: false,
};

const linuxDiagnostics: LinuxCaptureDiagnostics = {
  distribution: 'Debian GNU/Linux 13 (trixie)',
  distributionId: 'debian',
  distributionLike: [],
  distributionVersion: '13',
  kernel: '6.12.0-amd64',
  architecture: 'x86_64',
  desktop: 'GNOME',
  sessionType: 'x11',
  displayServer: 'X11',
  backend: 'xdg-portal-pipewire',
  portal: {
    available: true,
    version: 5,
    monitor: true,
    window: true,
    metadataCursor: true,
    errorCode: null,
    detail: null,
  },
  pipewire: { available: true, errorCode: null, detail: null },
  ffmpeg: {
    available: true,
    encoder: 'libx264',
    codec: 'h264',
    hardware: false,
    errorCode: null,
    detail: null,
  },
  recordingAvailable: true,
};

const createInteractionAccess = (
  initialStatus: InteractionAccessViewState,
  onRequest: (status: Ref<InteractionAccessViewState>) => Promise<void> = async () => {},
) => {
  const status = ref<InteractionAccessViewState>(initialStatus);
  const enabled = ref(false);
  const noticeDismissed = ref(false);
  const requesting = ref(false);
  const access: ReturnType<typeof useInteractionAccess> = {
    status,
    enabled,
    noticeDismissed,
    requesting,
    recordingEnabled: computed(() => enabled.value && status.value.state === 'available'),
    recordingRequested: computed(() => enabled.value && noticeDismissed.value),
    hydrate: (_nextPreferences: PreferenceSettings) => {},
    refresh: async () => {},
    request: async () => {
      requesting.value = true;
      try {
        await onRequest(status);
      } finally {
        requesting.value = false;
      }
    },
    setEnabled: async (value: boolean) => {
      enabled.value = status.value.state === 'available' && value;
    },
  };
  return { access, status };
};

const mountHudIssues = (
  interactionStatus: InteractionAccessViewState,
  onRequest?: (status: Ref<InteractionAccessViewState>) => Promise<void>,
  diagnostics?: LinuxCaptureDiagnostics,
) => {
  let state!: ReturnType<typeof useHudIssues>;
  const interaction = createInteractionAccess(interactionStatus, onRequest);
  const catalog = ref<CaptureCatalog | null>(
    diagnostics
      ? {
          sources: [],
          capabilities: {},
          diagnostics: { platform: 'linux', linux: diagnostics },
        }
      : null,
  );
  const shownError = ref('');
  const cameraId = ref('off');
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useHudIssues(catalog, shownError, interaction.access, cameraId);
        return () => h('div');
      },
    }),
  );
  return { state, wrapper, interaction, shownError, cameraId };
};

describe('useHudIssues camera preview', () => {
  const cameraIssue = (state: ReturnType<typeof useHudIssues>) =>
    state.hudIssues.value.find((issue) => issue.id === 'camera-capture');

  it('offers to keep the camera out of screen recordings once a camera is on', async () => {
    capture.getCaptureHiding.mockResolvedValue('available');
    capture.enableCaptureHiding.mockRejectedValueOnce(new Error('read-only home'));
    capture.enableCaptureHiding.mockResolvedValueOnce('restart-required');
    const { state, wrapper, cameraId } = mountHudIssues(available);
    await flushPromises();
    expect(cameraIssue(state)).toBeUndefined();
    expect(capture.getCaptureHiding).not.toHaveBeenCalled();

    cameraId.value = 'camera-1';
    await flushPromises();
    expect(cameraIssue(state)).toMatchObject({
      details: ['cameraCaptureDescription'],
      actionLabel: 'cameraCaptureHide',
    });
    await state.handleHudIssueAction('camera-capture');
    expect(cameraIssue(state)!.details).toEqual(['cameraCaptureDescription', 'read-only home']);
    await state.handleHudIssueAction('camera-capture');
    expect(cameraIssue(state)).toMatchObject({ details: ['cameraCaptureRestart'], actionLabel: undefined });

    cameraId.value = 'off';
    await flushPromises();
    expect(cameraIssue(state)).toBeUndefined();
    wrapper.unmount();
  });

  it.each(['active', 'unsupported'])('says nothing when hiding is %s', async (hiding) => {
    capture.getCaptureHiding.mockResolvedValue(hiding);
    const { state, wrapper, cameraId } = mountHudIssues(available);
    cameraId.value = 'camera-1';
    await flushPromises();
    expect(cameraIssue(state)).toBeUndefined();
    wrapper.unmount();
  });
});

describe('useHudIssues input access', () => {
  beforeEach(() => {
    capture.platform = 'linux';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows structured retryable failures as errors with the authorize action', () => {
    const { state, wrapper } = mountHudIssues(accessFailure);

    expect(state.hudIssues.value).toEqual([
      expect.objectContaining({
        id: 'interaction-access',
        tone: 'error',
        details: [accessFailure.error?.message],
        actionLabel: 'authorizeInteractions',
        actionLoading: false,
        actionDisabled: false,
      }),
    ]);
    wrapper.unmount();
  });

  it('clears the failed issue after authorization and shows the existing success feedback', async () => {
    const { state, wrapper, interaction } = mountHudIssues(accessFailure, async (status) => {
      status.value = available;
    });

    await state.handleHudIssueAction('interaction-access');
    await nextTick();

    expect(interaction.access.requesting.value).toBe(false);
    expect(state.hudIssues.value).toEqual([
      expect.objectContaining({
        id: 'interaction-success',
        tone: 'success',
        title: 'interactionAccessGranted',
        details: ['interactionAccessGrantedDescription'],
      }),
    ]);
    wrapper.unmount();
  });

  it('keeps missing Polkit as a nonretryable guided issue', () => {
    const missingPolkit: InputAccessStatus = {
      state: 'unavailable',
      canRequest: false,
      clicks: false,
      shortcuts: false,
      recordsText: false,
      unavailableReason: 'polkit-unavailable',
    };
    const { state, wrapper } = mountHudIssues(missingPolkit, undefined, linuxDiagnostics);

    expect(state.hudIssues.value).toHaveLength(1);
    expect(state.hudIssues.value[0]).toMatchObject({
      id: 'interaction-unavailable',
      title: 'Polkit authorization unavailable',
      tone: 'info',
      details: ['Beam confirmed that pkexec is unavailable, so it cannot request protected input access.'],
      copyText: expect.stringContaining('sudo apt update && sudo apt install pkexec'),
    });
    expect(state.hudIssues.value[0]?.actionLabel).toBeUndefined();
    wrapper.unmount();
  });
});

describe('macOS click access guidance', () => {
  beforeEach(() => {
    capture.platform = 'darwin';
  });

  it.each(['permission-required', 'denied'] as const)('shows a macOS authorization action for %s access', (status) => {
    const { state, wrapper } = mountHudIssues({
      ...available,
      state: status,
      canRequest: true,
      clicks: false,
      shortcuts: false,
    });
    expect(state.hudIssues.value).toEqual([
      expect.objectContaining({
        id: 'interaction-access',
        title: 'interactionAccessNoticeTitleMac',
        details: ['interactionAccessNoticeDescriptionMac'],
        actionLabel: 'authorizeInteractions',
      }),
    ]);
    wrapper.unmount();
  });

  it('clears the permission issue after macOS authorization', async () => {
    const { state, wrapper } = mountHudIssues(
      { ...available, state: 'permission-required', canRequest: true },
      async (status) => {
        status.value = available;
      },
    );
    await state.handleHudIssueAction('interaction-access');
    expect(state.hudIssues.value).toEqual([expect.objectContaining({ id: 'interaction-success' })]);
    wrapper.unmount();
  });

  it('does not show Linux helper instructions for an unavailable macOS listener', () => {
    const { state, wrapper } = mountHudIssues({ ...available, state: 'unavailable', canRequest: false });
    expect(state.hudIssues.value[0]).toMatchObject({ details: ['interactionAccessNoticeDescriptionMac'] });
    expect(state.hudIssues.value[0]?.copyText).toBeUndefined();
    wrapper.unmount();
  });
});

describe('interaction issue lifecycle', () => {
  beforeEach(() => {
    capture.platform = 'linux';
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows recording errors alongside native setup requirements', () => {
    const diagnostics = {
      ...linuxDiagnostics,
      recordingAvailable: false,
      pipewire: { available: false, errorCode: 'pipewire-missing', detail: 'PipeWire is missing.' },
    };
    const { state, wrapper, shownError } = mountHudIssues(available, undefined, diagnostics);
    shownError.value = 'Recording could not start';
    expect(state.hudIssues.value.map((issue) => issue.id)).toEqual(['linux-requirements', 'recording-error']);
    expect(state.hudIssues.value[0]?.copyText).toContain('PipeWire');
    expect(state.hudIssues.value[1]?.details).toEqual(['Recording could not start']);
    wrapper.unmount();
  });

  it('expires successful authorization feedback and ignores unrelated actions', async () => {
    vi.useFakeTimers();
    const { state, wrapper, interaction } = mountHudIssues(available);
    await state.handleHudIssueAction('unrelated');
    expect(state.hudIssues.value).toEqual([]);
    await state.authorizeInteractionAccess();
    await state.authorizeInteractionAccess();
    expect(state.hudIssues.value[0]?.id).toBe('interaction-success');
    vi.advanceTimersByTime(1800);
    expect(state.hudIssues.value).toEqual([]);
    interaction.access.status.value = available;
    wrapper.unmount();
  });

  it.each(['checking', 'available'] as const)('does not show an access action while %s', (status) => {
    const { state, wrapper } = mountHudIssues({
      ...available,
      state: status,
      canRequest: false,
      ...(status === 'checking' ? { clicks: false, shortcuts: false } : {}),
    } as InteractionAccessViewState);
    expect(state.hudIssues.value).toEqual([]);
    wrapper.unmount();
  });

  it('explains a denied Linux authorization without inventing a native error', async () => {
    const { state, wrapper, interaction } = mountHudIssues({ ...available, state: 'denied', canRequest: true });
    interaction.access.requesting.value = true;
    expect(state.hudIssues.value[0]).toMatchObject({
      details: ['interactionAccessDeniedDescription'],
      actionLabel: 'authorizingInteractions',
      actionLoading: true,
      actionDisabled: true,
    });
    await state.authorizeInteractionAccess();
    expect(state.hudIssues.value[0]?.id).toBe('interaction-access');
    wrapper.unmount();
  });

  it('shows retryable unavailable access without assuming a denial', () => {
    const { state, wrapper } = mountHudIssues({ ...available, state: 'unavailable', canRequest: true });
    expect(state.hudIssues.value[0]?.details).toEqual(['interactionAccessNoticeDescription']);
    wrapper.unmount();
  });

  it('keeps native macOS failures actionable without Linux helper copy', () => {
    capture.platform = 'darwin';
    const { state, wrapper } = mountHudIssues({
      ...available,
      state: 'unavailable',
      canRequest: false,
      error: { code: 'tap-disabled', message: 'Native listener could not resume.' },
    });
    expect(state.hudIssues.value[0]?.details).toEqual(['Native listener could not resume.']);
    wrapper.unmount();
  });

  it('does not show an input permission banner on Windows', () => {
    capture.platform = 'win32';
    const { state, wrapper } = mountHudIssues({ ...available, state: 'permission-required', canRequest: true });
    expect(state.hudIssues.value).toEqual([]);
    wrapper.unmount();
  });
});
