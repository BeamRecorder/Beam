const { createDefaultCursorClickEffects } = require('../packages/engine/src/capture/cursor-click-schema.js');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {
  emptyComposition,
  importMedia,
  materializeComposition,
  migrateComposition,
  normalizeComposition,
  pruneProjectMedia,
} = require('../apps/desktop/electron/projects/clip-composition.cjs');
const { createProjectStore } = require('../apps/desktop/electron/projects/project-store.cjs');

const setup = () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-clips-'));
  return { directory };
};

test('screen cursor visibility survives project storage for independently cut fragments', () => {
  const asset = {
    id: 'screen',
    kind: 'video',
    name: 'Recording',
    fileName: 'screen.mp4',
    durationMs: 2000,
    width: 100,
    height: 50,
    origin: 'project',
  };
  const composition = {
    ...emptyComposition(),
    assets: [asset],
    clips: [
      visualClip(asset.id, { id: 'left', kind: 'screen', trackId: 'recording', showCursor: true }),
      visualClip(asset.id, {
        id: 'right',
        kind: 'screen',
        trackId: 'recording',
        timelineStartMs: 1000,
        sourceInMs: 1000,
        showCursor: false,
      }),
    ],
  };
  const saved = normalizeComposition(composition);
  const reopened = normalizeComposition(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(
    reopened.clips.map((clip) => clip.showCursor),
    [true, false],
  );
  assert.deepEqual(
    composition.clips.map((clip) => clip.showCursor),
    [true, false],
  );
});

test('linked clips keep their link in storage when their timing and speed differ', () => {
  const asset = (id) => ({
    id,
    kind: 'video',
    name: id,
    fileName: `${id}.mp4`,
    durationMs: 2000,
    width: 100,
    height: 50,
    origin: 'project',
  });
  const linked = { groupId: 'link' };
  const saved = normalizeComposition({
    ...emptyComposition(),
    assets: [asset('screen'), asset('camera')],
    clips: [
      visualClip('screen', { id: 'screen', kind: 'screen', trackId: 'screen', ...linked }),
      visualClip('camera', {
        id: 'camera',
        kind: 'webcam',
        trackId: 'camera',
        timelineStartMs: 1,
        order: 1,
        ...linked,
      }),
    ],
  });
  assert.deepEqual(
    normalizeComposition(JSON.parse(JSON.stringify(saved))).clips.map((clip) => [clip.groupId, clip.timelineStartMs]),
    [
      ['link', 0],
      ['link', 1],
    ],
  );
});

test('legacy screen clips keep inherited cursor visibility when saved', () => {
  const asset = {
    id: 'screen',
    kind: 'video',
    name: 'Recording',
    fileName: 'screen.mp4',
    durationMs: 2000,
    width: 100,
    height: 50,
    origin: 'project',
  };
  const composition = { ...emptyComposition(), assets: [asset], clips: [visualClip(asset.id, { kind: 'screen' })] };
  assert.equal(Object.hasOwn(normalizeComposition(composition).clips[0], 'showCursor'), false);
});

test('project storage rejects invalid cursor visibility and visibility on non-screen clips', () => {
  const asset = {
    id: 'screen',
    kind: 'video',
    name: 'Recording',
    fileName: 'screen.mp4',
    durationMs: 2000,
    width: 100,
    height: 50,
    origin: 'project',
  };
  for (const patch of [
    { kind: 'screen', showCursor: 'off' },
    { kind: 'screen', showCursor: null },
    { kind: 'video', showCursor: true },
    { kind: 'webcam', showCursor: false },
  ]) {
    assert.throws(
      () => normalizeComposition({ ...emptyComposition(), assets: [asset], clips: [visualClip(asset.id, patch)] }),
      /cursor visibility/i,
    );
  }
});

const visualClip = (assetId, overrides = {}) => ({
  id: 'clip-video',
  kind: 'video',
  name: 'Video',
  assetId,
  timelineStartMs: 0,
  timelineDurationMs: 1_000,
  sourceInMs: 0,
  sourceDurationMs: 1_000,
  playbackRate: 1,
  transitions: { entry: null, exit: null },
  enabled: true,
  order: 0,
  transform: { x: 0, y: 0, width: 1, height: 1 },
  appearance: {
    cornerRadius: 'sm',
    shadowSize: 'md',
    shadowBlur: 20,
    shadowMode: 'solid',
    shadowColor: '#000000',
    shadowDirection: 'all',
    borderEnabled: false,
    borderColor: '#000000',
    borderWidth: 1,
    frame: 'none',
    frameTitle: '',
    frameColor: '#c0c0c0',
    frameShowMenu: true,
    frameShowScrollbars: true,
    frameChromeScale: 1,
    phoneFrameFill: { kind: 'color', color: '#000000' },
  },
  isMirrored: false,
  isMirroredY: false,
  ...overrides,
  trackId: overrides.trackId ?? overrides.id ?? 'clip-video',
});

const webcamClip = (assetId, overrides = {}) => {
  const clip = visualClip(assetId, {
    id: 'clip-webcam',
    kind: 'webcam',
    trackId: 'camera-track',
    transform: { x: 0.17, y: 0.23, width: 0.31, height: 0.27 },
    crop: { x: 0.11, y: 0.07, width: 0.73, height: 0.81 },
    isMirrored: true,
    isMirroredY: true,
    ...overrides,
  });
  if (!Object.hasOwn(overrides, 'cameraLayoutPreset')) delete clip.cameraLayoutPreset;
  if (!Object.hasOwn(overrides, 'cameraFramingPreset')) delete clip.cameraFramingPreset;
  return clip;
};

const cursorPresentation = (
  motion = {
    preset: 'smooth',
    smoothing: 0.67,
    springMassMultiplier: 1.29,
    motionBlur: 0.4,
  },
) => ({
  selectedCursor: 'automatic',
  size: 45,
  color: '#000000',
  shadow: { enabled: true, blur: 6, color: '#000000', direction: 'bottom' },
  clickEffects: {
    left: {
      springEnabled: true,
      springIntensity: 50,
      rippleEnabled: true,
      rippleSize: 30,
      rippleColor: '#ff5a1f',
    },
    right: {
      springEnabled: true,
      springIntensity: 50,
      rippleEnabled: true,
      rippleSize: 30,
      rippleColor: '#6366f1',
    },
  },
  motion,
});

const audioClip = (assetId, overrides = {}) => ({
  id: 'clip-audio',
  kind: 'audio',
  name: 'Audio',
  assetId,
  role: 'imported',
  volume: 100,
  timelineStartMs: 0,
  timelineDurationMs: 1_000,
  sourceInMs: 0,
  sourceDurationMs: 1_000,
  playbackRate: 1,
  transitions: { entry: null, exit: null },
  enabled: true,
  order: 1,
  ...overrides,
});

const captionStyle = (overrides = {}) => ({
  color: '#ffffff',
  fontSize: 42,
  wrap: true,
  shadowColor: '#000000',
  shadowBlur: 4,
  shape: {
    preset: 'rounded',
    radius: 35,
    color: '#000000',
    opacity: 0,
    blur: 0,
    padding: 30,
  },
  outlineColor: '#000000',
  outlineWidth: 6,
  extrusionDepth: 4,
  placement: 'bottom',
  ...overrides,
});

const canonicalCaptionStyle = (overrides = {}) => ({
  ...captionStyle(),
  fontFamily: 'sans-serif',
  fontWeight: 800,
  fontStyle: 'normal',
  textDecoration: 'none',
  textAlign: 'center',
  lineHeight: 1.2,
  letterSpacing: 0,
  wordHighlight: {
    enabled: false,
    displayMode: 'sentence',
    fill: 'solid',
    color: '#facc15',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { id: 'highlight-start', position: 0, color: '#facc15', alpha: 1 },
        { id: 'highlight-end', position: 1, color: '#fb7185', alpha: 1 },
      ],
    },
    effect: 'pop',
    intensity: 55,
    inactiveOpacity: 72,
  },
  ...overrides,
});

const textCaption = (overrides = {}) => ({
  type: 'text',
  sentences: [{ id: 'sentence', text: 'Caption', startMs: 0, endMs: 1_000, words: [] }],
  style: captionStyle(),
  ...overrides,
});

const keyboardCaption = (overrides = {}) => ({
  type: 'keyboard',
  steps: [
    { offsetMs: 0, modifiers: ['control'], key: 'k' },
    { offsetMs: 240, modifiers: ['control'], key: 'c' },
  ],
  followCursor: false,
  recordedPlatform: 'linux',
  sourceSessionId: 'session-keyboard',
  style: captionStyle(),
  ...overrides,
});

const captionClip = (caption, overrides = {}) => ({
  id: 'clip-caption',
  kind: 'caption',
  name: 'Caption',
  timelineStartMs: 0,
  timelineDurationMs: 1_000,
  sourceInMs: 0,
  sourceDurationMs: 1_000,
  playbackRate: 1,
  transitions: { entry: null, exit: null },
  enabled: true,
  order: 0,
  caption,
  ...overrides,
});

const colorClip = (overrides = {}) => ({
  id: 'clip-color',
  kind: 'color',
  name: 'Color',
  trackId: 'color-track',
  timelineStartMs: 0,
  timelineDurationMs: 3_000,
  sourceInMs: 0,
  sourceDurationMs: 3_000,
  playbackRate: 1,
  transitions: { entry: null, exit: null },
  enabled: true,
  order: 0,
  transform: { x: 0, y: 0, width: 1, height: 1 },
  fill: { kind: 'color', color: '#111827' },
  ...overrides,
});

test('preserves the logical caption layer identity during normalization', () => {
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [],
    keyboardCaptionSessions: [],
    clips: [captionClip(textCaption(), { captionLayerId: 'ai-caption-layer' })],
  });

  assert.equal(normalized.clips[0].captionLayerId, 'ai-caption-layer');
});

test('imports allowed project media and rejects unsupported extensions', () => {
  const { directory } = setup();
  const source = path.join(directory, 'voice.wav');
  fs.writeFileSync(source, 'sound');
  const asset = importMedia(directory, { kind: 'audio', source });
  assert.equal(asset.kind, 'audio');
  assert.match(asset.src, /^file:/);
  assert.ok(fs.existsSync(path.join(directory, 'media', asset.fileName)));

  const unsafe = path.join(directory, 'unsafe.exe');
  fs.writeFileSync(unsafe, 'no');
  assert.throws(() => importMedia(directory, { kind: 'video', source: unsafe }), /non autorisé/);
});

test('rejects GIF media with an explicit unsupported-format error', () => {
  const { directory } = setup();
  const source = path.join(directory, 'animated.gif');
  fs.writeFileSync(source, 'GIF89a');

  assert.throws(() => importMedia(directory, { kind: 'image', source }), /GIF not supported/);
});

test('normalizes canonical clip timing, linked groups and appearance', () => {
  const asset = {
    id: 'asset-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 2_000,
    width: 1920,
    height: 1080,
    origin: 'project',
  };
  const groupId = 'recording';
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [
      visualClip(asset.id, {
        groupId,
        appearance: {
          cornerRadius: 37,
          shadowSize: 'sm',
          shadowBlur: 40,
          shadowMode: 'solid',
          shadowColor: '#112233',
          shadowDirection: 'bottom',
          borderEnabled: true,
          borderColor: '#abcdef',
          borderWidth: 4,
          frame: 'safari',
          frameTitle: '',
          frameColor: '#c0c0c0',
          frameShowMenu: true,
          frameShowScrollbars: true,
          frameChromeScale: 1,
        },
      }),
      audioClip(asset.id, { groupId }),
    ],
  });
  assert.deepEqual(
    normalized.clips.map((clip) => [clip.kind, clip.groupId, clip.timelineDurationMs]),
    [
      ['video', groupId, 1_000],
      ['audio', groupId, 1_000],
    ],
  );
  assert.deepEqual(normalized.clips[0].appearance, {
    cornerRadius: 37,
    shadowSize: 'sm',
    shadowColor: '#112233',
    shadowDirection: 'bottom',
    borderEnabled: true,
    borderColor: '#abcdef',
    borderWidth: 4,
    frame: 'safari',
    frameTitle: '',
    frameColor: '#c0c0c0',
    frameShowMenu: true,
    frameShowScrollbars: true,
    frameChromeScale: 1,
    phoneFrameFill: { kind: 'color', color: '#000000' },
    shadowBlur: 40,
    shadowMode: 'solid',
  });
});

test('preserves a session segment start offset when normalizing a saved composition', () => {
  const asset = {
    id: 'session-second',
    kind: 'video',
    name: 'Second segment',
    fileName: null,
    durationMs: 2_000,
    width: 100,
    height: 50,
    origin: 'session',
    sessionId: 'session-1',
    sessionPath: 'screen/second.webm',
    sessionStartMs: 7_000,
  };
  const composition = {
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [visualClip(asset.id, { id: 'second', timelineStartMs: 2_000 })],
  };

  assert.equal(normalizeComposition(composition).assets[0].sessionStartMs, 7_000);
  assert.throws(
    () =>
      normalizeComposition({
        ...composition,
        assets: [{ ...asset, sessionStartMs: -1 }],
      }),
    /Début de segment invalide/,
  );
});

test('round-trips optional clip lock flags without materializing omitted values', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-clip-locks-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Clip locks' });
  const source = path.join(root, 'clip.mp4');
  fs.writeFileSync(source, 'video');
  const imported = store.importEditorMedia(project.id, {
    kind: 'video',
    source,
  });
  const asset = { ...imported, durationMs: 1_000, width: 1_280, height: 720 };
  const state = store.editorState(project.id);
  state.composition = {
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [
      visualClip(asset.id, { id: 'locked-clip', locked: true }),
      visualClip(asset.id, { id: 'unlocked-clip', locked: false }),
      visualClip(asset.id, { id: 'legacy-clip' }),
    ],
  };

  const saved = store.saveEditorState(project.id, state);
  const persisted = JSON.parse(fs.readFileSync(path.join(store.directoryFor(project.id), 'project.json'), 'utf8'));
  const reopened = store.editorState(project.id);
  const lockValues = (clips) => Object.fromEntries(clips.map((clip) => [clip.id, clip.locked]));

  const expected = {
    'locked-clip': true,
    'unlocked-clip': false,
    'legacy-clip': undefined,
  };
  assert.deepEqual(lockValues(saved.composition.clips), expected);
  assert.deepEqual(lockValues(persisted.editor.composition.clips), expected);
  assert.deepEqual(lockValues(reopened.composition.clips), expected);
  assert.equal(
    Object.hasOwn(
      reopened.composition.clips.find((clip) => clip.id === 'legacy-clip'),
      'locked',
    ),
    false,
  );
});

test('round-trips recording clip links, explicit detachment, and omitted legacy values', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-recording-links-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Recording links' });
  const source = path.join(root, 'clip.mp4');
  fs.writeFileSync(source, 'video');
  const imported = store.importEditorMedia(project.id, {
    kind: 'video',
    source,
  });
  const asset = { ...imported, durationMs: 1_000, width: 1_280, height: 720 };
  const state = store.editorState(project.id);
  state.composition = {
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [
      visualClip(asset.id, {
        id: 'linked-clip',
        recordingClipId: 'screen-recording',
      }),
      visualClip(asset.id, { id: 'detached-clip', recordingClipId: null }),
      visualClip(asset.id, { id: 'legacy-clip' }),
    ],
  };

  const saved = store.saveEditorState(project.id, state);
  const persisted = JSON.parse(fs.readFileSync(path.join(store.directoryFor(project.id), 'project.json'), 'utf8'));
  const reopened = store.editorState(project.id);
  const recordingLinkValues = (clips) => Object.fromEntries(clips.map((clip) => [clip.id, clip.recordingClipId]));
  const expected = {
    'linked-clip': 'screen-recording',
    'detached-clip': null,
    'legacy-clip': undefined,
  };

  assert.deepEqual(recordingLinkValues(saved.composition.clips), expected);
  assert.deepEqual(recordingLinkValues(persisted.editor.composition.clips), expected);
  assert.deepEqual(recordingLinkValues(reopened.composition.clips), expected);
  assert.equal(
    Object.hasOwn(
      reopened.composition.clips.find((clip) => clip.id === 'legacy-clip'),
      'recordingClipId',
    ),
    false,
  );
});

test('rejects invalid recording clip link values during normalization', () => {
  const asset = {
    id: 'recording-asset',
    kind: 'video',
    name: 'Recording',
    fileName: 'recording.mp4',
    durationMs: 1_000,
    width: 1_280,
    height: 720,
    origin: 'project',
  };
  for (const recordingClipId of [42, false, {}, '']) {
    assert.throws(
      () =>
        normalizeComposition({
          schemaVersion: 14,
          assets: [asset],
          keyboardCaptionSessions: [],
          clips: [visualClip(asset.id, { recordingClipId })],
        }),
      /Lien de piste enregistrée invalide/,
    );
  }
});

test('normalizes voiceover clips with audio analyses and persisted normalization', () => {
  const analysis = {
    version: 1,
    key: 'voiceover-asset:0:2000:v1',
    rangeStartMs: 0,
    rangeDurationMs: 2_000,
    sampleRate: 48_000,
    channels: 2,
    integratedLufs: -18.25,
    samplePeakDbfs: -3.1,
    truePeakDbtp: -2.2,
  };
  const normalization = {
    enabled: true,
    mode: 'lufs',
    targetLufs: -16,
    targetPeakDbtp: -1,
    appliedGainDb: 2.25,
    analysisVersion: 1,
    analysisKey: analysis.key,
  };
  const normalized = normalizeComposition({
    schemaVersion: 14,
    keyboardCaptionSessions: [],
    assets: [
      {
        id: 'voiceover-asset',
        kind: 'audio',
        name: 'Voice-over',
        fileName: 'voiceover.webm',
        durationMs: 2_000,
        width: null,
        height: null,
        origin: 'project',
        audioAnalyses: [analysis],
      },
    ],
    clips: [
      audioClip('voiceover-asset', {
        id: 'voiceover-clip',
        role: 'voiceover',
        normalization,
      }),
    ],
  });

  assert.equal(normalized.clips[0].role, 'voiceover');
  assert.deepEqual(normalized.clips[0].normalization, normalization);
  assert.deepEqual(normalized.assets[0].audioAnalyses, [analysis]);
});

test('migrates and persists schema v13 voiceover metadata into schema v14', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-voiceover-migration-'));
  try {
    const store = createProjectStore(root);
    const project = store.create({ name: 'Voice-over migration' });
    const source = path.join(root, 'voiceover.webm');
    fs.writeFileSync(source, 'webm');
    const asset = store.importEditorMedia(project.id, {
      kind: 'audio',
      source,
    });
    const analysis = {
      version: 1,
      key: `${asset.id}:0:1200:v1`,
      rangeStartMs: 0,
      rangeDurationMs: 1_200,
      sampleRate: 48_000,
      channels: 1,
      integratedLufs: -20,
      samplePeakDbfs: -4,
      truePeakDbtp: -3,
    };
    const normalization = {
      enabled: true,
      mode: 'lufs',
      targetLufs: -16,
      targetPeakDbtp: -1,
      appliedGainDb: 4,
      analysisVersion: 1,
      analysisKey: analysis.key,
    };
    const directory = store.directoryFor(project.id);
    const manifestPath = path.join(directory, 'project.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.editor.composition = {
      schemaVersion: 13,
      keyboardCaptionSessions: [],
      assets: [{ ...asset, durationMs: 1_200, audioAnalyses: [analysis] }],
      clips: [
        audioClip(asset.id, {
          id: 'migrated-voiceover',
          timelineDurationMs: 1_200,
          sourceDurationMs: 1_200,
          role: 'voiceover',
          normalization,
        }),
      ],
    };
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

    const migrated = store.editorState(project.id);
    assert.equal(migrated.composition.schemaVersion, 14);
    assert.equal(migrated.composition.clips[0].role, 'voiceover');
    assert.deepEqual(migrated.composition.clips[0].normalization, normalization);
    assert.deepEqual(migrated.composition.assets[0].audioAnalyses, [analysis]);

    const rewritten = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(rewritten.editor.composition.schemaVersion, 14);
    assert.equal(rewritten.editor.composition.clips[0].role, 'voiceover');
    assert.deepEqual(rewritten.editor.composition.clips[0].normalization, normalization);
    assert.deepEqual(rewritten.editor.composition.assets[0].audioAnalyses, [analysis]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('normalizes the supported phone frame values and rejects unknown frames', () => {
  const asset = {
    id: 'asset-phone-frame',
    kind: 'video',
    name: 'Phone recording',
    fileName: 'phone-recording.mp4',
    durationMs: 1_000,
    width: 1_920,
    height: 1_080,
    origin: 'project',
  };

  for (const frame of ['iphone-16-max', 'pixel-9-pro']) {
    const normalized = normalizeComposition({
      schemaVersion: 14,
      assets: [asset],
      keyboardCaptionSessions: [],
      clips: [
        visualClip(asset.id, {
          appearance: { ...visualClip(asset.id).appearance, frame },
        }),
      ],
    });
    assert.equal(normalized.clips[0].appearance.frame, frame);
  }

  for (const frame of ['iphone-16-pro', 'pixel', ''])
    assert.throws(
      () =>
        normalizeComposition({
          schemaVersion: 14,
          assets: [asset],
          keyboardCaptionSessions: [],
          clips: [
            visualClip(asset.id, {
              appearance: { ...visualClip(asset.id).appearance, frame },
            }),
          ],
        }),
      /Apparence|invalide/i,
    );
});

test('persists solid, radial-gradient, adaptive and continuity phone fit backgrounds', () => {
  const asset = {
    id: 'asset-phone-fill',
    kind: 'video',
    name: 'Phone recording',
    fileName: 'phone-fill.mp4',
    durationMs: 1_000,
    width: 1_920,
    height: 1_080,
    origin: 'project',
  };
  const fills = [
    { kind: 'color', color: '#102030' },
    {
      kind: 'gradient',
      gradient: {
        type: 'radial',
        angle: 270,
        stops: [
          { id: 'inner', position: 0, color: '#ffffff', alpha: 0.3 },
          { id: 'outer', position: 1, color: '#123456', alpha: 0.85 },
        ],
      },
    },
    { kind: 'adaptive' },
    { kind: 'continuity', blur: 32, brightness: 72 },
  ];

  for (const phoneFrameFill of fills) {
    const normalized = normalizeComposition({
      schemaVersion: 14,
      assets: [asset],
      keyboardCaptionSessions: [],
      clips: [
        visualClip(asset.id, {
          appearance: {
            ...visualClip(asset.id).appearance,
            frame: 'iphone-16-max',
            phoneFrameFill,
          },
        }),
      ],
    });
    assert.deepEqual(normalized.clips[0].appearance.phoneFrameFill, phoneFrameFill);
  }
});

test('defaults omitted phone fit backgrounds for legacy appearances', () => {
  const asset = {
    id: 'asset-phone-legacy-fill',
    kind: 'video',
    name: 'Legacy phone recording',
    fileName: 'legacy-phone.mp4',
    durationMs: 1_000,
    width: 1_920,
    height: 1_080,
    origin: 'project',
  };
  const appearance = { ...visualClip(asset.id).appearance };
  delete appearance.phoneFrameFill;
  const source = visualClip(asset.id, {
    appearance: { ...appearance, frame: 'pixel-9-pro' },
  });
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [source],
  });
  assert.deepEqual(normalized.clips[0].appearance.phoneFrameFill, {
    kind: 'color',
    color: '#000000',
  });

  const migrated = migrateComposition(
    {
      schemaVersion: 11,
      assets: [asset],
      keyboardCaptionSessions: [],
      clips: [source],
    },
    true,
    [],
  );
  assert.deepEqual(migrated.clips[0].appearance.phoneFrameFill, {
    kind: 'color',
    color: '#000000',
  });
});

test('rejects invalid phone fit backgrounds while accepting only adaptive as a special mode', () => {
  const asset = {
    id: 'asset-invalid-phone-fill',
    kind: 'video',
    name: 'Phone recording',
    fileName: 'invalid-phone-fill.mp4',
    durationMs: 1_000,
    width: 1_920,
    height: 1_080,
    origin: 'project',
  };
  const invalidFills = [
    null,
    { kind: 'color', color: '#fff' },
    { kind: 'gradient', gradient: { type: 'radial', angle: 0, stops: [] } },
    {
      kind: 'gradient',
      gradient: {
        type: 'radial',
        angle: 0,
        stops: [
          { id: 'inner', position: 0, color: '#ffffff', alpha: 1 },
          { id: 'outer', position: 1, color: '#000000', alpha: 1.1 },
        ],
      },
    },
    { kind: 'continuity', blur: '32', brightness: 72 },
    { kind: 'continuity', blur: 32 },
  ];
  for (const phoneFrameFill of invalidFills)
    assert.throws(
      () =>
        normalizeComposition({
          schemaVersion: 14,
          assets: [asset],
          keyboardCaptionSessions: [],
          clips: [
            visualClip(asset.id, {
              appearance: {
                ...visualClip(asset.id).appearance,
                phoneFrameFill,
              },
            }),
          ],
        }),
      /remplissage|couleur|dégradé|étape|invalide/i,
    );

  const adaptive = normalizeComposition({
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [
      visualClip(asset.id, {
        appearance: {
          ...visualClip(asset.id).appearance,
          phoneFrameFill: { kind: 'adaptive' },
        },
      }),
    ],
  });
  assert.deepEqual(adaptive.clips[0].appearance.phoneFrameFill, {
    kind: 'adaptive',
  });
});

test('clamps continuity phone fit background settings during normalization', () => {
  const asset = {
    id: 'asset-clamped-phone-fill',
    kind: 'video',
    name: 'Phone recording',
    fileName: 'clamped-phone-fill.mp4',
    durationMs: 1_000,
    width: 1_920,
    height: 1_080,
    origin: 'project',
  };
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [
      visualClip(asset.id, {
        appearance: {
          ...visualClip(asset.id).appearance,
          frame: 'iphone-16-max',
          phoneFrameFill: { kind: 'continuity', blur: -12, brightness: 130 },
        },
      }),
    ],
  });

  assert.deepEqual(normalized.clips[0].appearance.phoneFrameFill, {
    kind: 'continuity',
    blur: 0,
    brightness: 100,
  });
});

test('round-trips text and keyboard captions in the canonical composition schema', () => {
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [],
    keyboardCaptionSessions: ['session-keyboard', 'session-keyboard'],
    clips: [
      captionClip(textCaption({ style: canonicalCaptionStyle() })),
      captionClip(keyboardCaption({ style: canonicalCaptionStyle() }), {
        id: 'clip-keyboard',
        order: 1,
      }),
    ],
  });

  assert.equal(normalized.schemaVersion, 14);
  assert.deepEqual(normalized.keyboardCaptionSessions, ['session-keyboard']);
  assert.equal(normalized.clips[0].caption.type, 'text');
  assert.deepEqual(normalized.clips[1].caption, keyboardCaption({ style: canonicalCaptionStyle() }));
});

test('persists the grouped caption shape style in schema v14', () => {
  const shape = {
    preset: 'custom',
    radius: 74,
    color: '#123456',
    opacity: 58,
    blur: 19,
    padding: 42,
  };
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [],
    keyboardCaptionSessions: [],
    clips: [captionClip(textCaption({ style: captionStyle({ shape }) }))],
  });

  assert.deepEqual(normalized.clips[0].caption.style.shape, shape);
  assert.equal(Object.hasOwn(normalized.clips[0].caption.style, 'backdropBlur'), false);
});

test('keeps 256px caption fonts and clamps larger persisted values', () => {
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [],
    keyboardCaptionSessions: ['session-keyboard'],
    clips: [
      captionClip(textCaption({ style: canonicalCaptionStyle({ fontSize: 256 }) })),
      captionClip(keyboardCaption({ style: canonicalCaptionStyle({ fontSize: 512 }) }), {
        id: 'clip-keyboard',
        order: 1,
      }),
    ],
  });

  assert.equal(normalized.clips[0].caption.style.fontSize, 256);
  assert.equal(normalized.clips[1].caption.style.fontSize, 256);
});

test('round-trips an assetless blur overlay with its effect settings', () => {
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [],
    keyboardCaptionSessions: [],
    clips: [
      {
        id: 'blur',
        trackId: 'blur',
        kind: 'blur',
        name: 'Blur',
        timelineStartMs: 500,
        timelineDurationMs: 5_000,
        sourceInMs: 0,
        sourceDurationMs: 5_000,
        playbackRate: 1,
        transitions: { entry: null, exit: null },
        enabled: true,
        order: 0,
        transform: { x: 0.2, y: 0.3, width: 0.4, height: 0.25 },
        shape: 'circle',
        mode: 'pixelated',
        strength: 80,
        color: '#123456',
      },
    ],
  });
  assert.deepEqual(normalized.clips[0], {
    id: 'blur',
    trackId: 'blur',
    kind: 'blur',
    assetId: '',
    name: 'Blur',
    timelineStartMs: 500,
    timelineDurationMs: 5_000,
    sourceInMs: 0,
    sourceDurationMs: 5_000,
    playbackRate: 1,
    transitions: { entry: null, exit: null },
    enabled: true,
    order: 0,
    transform: { x: 0.2, y: 0.3, width: 0.4, height: 0.25 },
    shape: 'circle',
    mode: 'pixelated',
    strength: 80,
    feather: 0,
    cornerRadius: 0,
    tintOpacity: 0,
    color: '#123456',
  });
});

test('round-trips assetless highlight overlays with bounded opacity and color', () => {
  const highlightClip = (overrides = {}) => ({
    id: 'highlight',
    trackId: 'highlight',
    kind: 'blur',
    name: 'Highlight',
    timelineStartMs: 500,
    timelineDurationMs: 2_000,
    sourceInMs: 0,
    sourceDurationMs: 2_000,
    playbackRate: 1,
    transitions: { entry: null, exit: null },
    enabled: true,
    order: 0,
    transform: { x: 0.2, y: 0.3, width: 0.4, height: 0.25 },
    shape: 'rectangle',
    mode: 'highlight',
    strength: 60,
    feather: 14,
    cornerRadius: 24,
    tintOpacity: 0,
    color: '#ffcc00',
    ...overrides,
  });
  const normalize = (clip) =>
    normalizeComposition({
      schemaVersion: 14,
      assets: [],
      keyboardCaptionSessions: [],
      clips: [clip],
    }).clips[0];

  for (const opacity of [0, 100]) {
    const normalized = normalize(highlightClip({ strength: opacity }));
    assert.equal(normalized.mode, 'highlight');
    assert.equal(normalized.strength, opacity);
    assert.equal(normalized.color, '#ffcc00');
    assert.equal(normalized.feather, 14);
    assert.equal(normalized.cornerRadius, 24);
  }

  for (const highlightColor of ['#123456', '#aabbccdd']) {
    const normalized = normalize(highlightClip({ highlightColor, tintOpacity: 20 }));
    assert.equal(normalized.highlightColor, highlightColor);
    assert.equal(normalized.tintOpacity, 20);
    assert.equal(normalize(JSON.parse(JSON.stringify(normalized))).highlightColor, highlightColor);
  }

  const legacyHighlight = normalize(highlightClip({ tintOpacity: 0 }));
  assert.equal(Object.hasOwn(legacyHighlight, 'highlightColor'), false);
  assert.equal(legacyHighlight.tintOpacity, 0);

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-highlight-project-save-'));
  try {
    const store = createProjectStore(root);
    for (const [index, highlightColor] of ['#123456', '#aabbccdd'].entries()) {
      const project = store.create({ name: `Highlight ${index}` });
      const editor = store.editorState(project.id);
      editor.composition.clips = [highlightClip({ highlightColor, tintOpacity: 20 })];
      const saved = store.saveEditorState(project.id, editor);
      const savedClip = saved.composition.clips[0];
      const manifestPath = path.join(store.directoryFor(project.id), 'project.json');
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      assert.equal(savedClip.highlightColor, highlightColor);
      assert.equal(savedClip.tintOpacity, 20);
      assert.equal(manifest.editor.composition.clips[0].highlightColor, highlightColor);
      assert.equal(manifest.editor.composition.clips[0].tintOpacity, 20);
    }

    const legacyProject = store.create({ name: 'Legacy highlight' });
    const legacyEditor = store.editorState(legacyProject.id);
    legacyEditor.composition.clips = [highlightClip({ tintOpacity: 0 })];
    const savedLegacy = store.saveEditorState(legacyProject.id, legacyEditor).composition.clips[0];
    assert.equal(Object.hasOwn(savedLegacy, 'highlightColor'), false);
    assert.equal(savedLegacy.tintOpacity, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }

  for (const invalid of [
    { mode: 'glow' },
    { color: 'yellow' },
    { highlightColor: null },
    { highlightColor: 12 },
    { highlightColor: 'red' },
    { highlightColor: '#123' },
    { strength: -0.01 },
    { strength: 100.01 },
    { strength: Number.NaN },
  ]) {
    assert.throws(() => normalize(highlightClip(invalid)), /invalide/i);
  }
});

test('normalizes assetless color layers and preserves their visual track ordering', () => {
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [],
    keyboardCaptionSessions: [],
    clips: [
      colorClip({
        id: 'color-solid',
        trackId: 'color-track',
        order: 0,
        fill: { kind: 'color', color: '#000000' },
      }),
      colorClip({
        id: 'color-radial',
        trackId: 'gradient-track',
        timelineStartMs: 3_000,
        order: 1,
        fill: {
          kind: 'gradient',
          gradient: {
            type: 'radial',
            angle: 135,
            stops: [
              { id: 'start', position: 0, color: '#ffffff', alpha: 1 },
              { id: 'end', position: 1, color: '#000000', alpha: 0.6 },
            ],
          },
        },
      }),
    ],
  });

  assert.deepEqual(
    normalized.clips.map((clip) => ({
      id: clip.id,
      trackId: clip.trackId,
      order: clip.order,
      assetId: clip.assetId,
    })),
    [
      { id: 'color-solid', trackId: 'color-track', order: 0, assetId: '' },
      { id: 'color-radial', trackId: 'gradient-track', order: 1, assetId: '' },
    ],
  );
  assert.deepEqual(normalized.clips[0].fill, {
    kind: 'color',
    color: '#000000',
  });
  assert.equal(normalized.clips[1].fill.kind, 'gradient');
  assert.equal(normalized.clips[1].fill.gradient.type, 'radial');
  assert.equal(normalized.clips[1].fill.gradient.stops[1].alpha, 0.6);
});

test('persists color layer appearance values through an editor-state round trip', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-color-layer-style-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Color layer style' });
  const state = store.editorState(project.id);
  state.composition = {
    schemaVersion: 14,
    assets: [],
    keyboardCaptionSessions: [],
    clips: [
      colorClip({
        opacityEnabled: true,
        opacity: 64,
        cornerRadius: 28,
        shadowSize: 'lg',
        shadowBlur: 46,
        shadowMode: 'adaptive',
        shadowColor: '#112233cc',
        shadowDirection: 'bottom-right',
        backdropBlurEnabled: true,
        backdropBlur: 72,
      }),
    ],
  };

  const saved = store.saveEditorState(project.id, state);
  const color = saved.composition.clips[0];
  assert.deepEqual(
    {
      opacityEnabled: color.opacityEnabled,
      opacity: color.opacity,
      cornerRadius: color.cornerRadius,
      shadowSize: color.shadowSize,
      shadowBlur: color.shadowBlur,
      shadowMode: color.shadowMode,
      shadowColor: color.shadowColor,
      shadowDirection: color.shadowDirection,
      backdropBlurEnabled: color.backdropBlurEnabled,
      backdropBlur: color.backdropBlur,
    },
    {
      opacityEnabled: true,
      opacity: 64,
      cornerRadius: 28,
      shadowSize: 'lg',
      shadowBlur: 46,
      shadowMode: 'adaptive',
      shadowColor: '#112233cc',
      shadowDirection: 'bottom-right',
      backdropBlurEnabled: true,
      backdropBlur: 72,
    },
  );

  const persisted = JSON.parse(fs.readFileSync(path.join(store.directoryFor(project.id), 'project.json'), 'utf8'));
  assert.deepEqual(persisted.editor.composition.clips[0], saved.composition.clips[0]);
  assert.deepEqual(store.editorState(project.id).composition.clips[0], saved.composition.clips[0]);
});

test('keeps legacy color layers without appearance fields compatible', () => {
  const legacy = colorClip({ id: 'legacy-color' });
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [],
    keyboardCaptionSessions: [],
    clips: [legacy],
  });
  const normalizedColor = normalized.clips[0];

  for (const key of [
    'opacityEnabled',
    'opacity',
    'cornerRadius',
    'shadowSize',
    'shadowBlur',
    'shadowMode',
    'shadowColor',
    'shadowDirection',
    'backdropBlurEnabled',
    'backdropBlur',
  ]) {
    assert.equal(Object.hasOwn(normalizedColor, key), false, `legacy color layer unexpectedly gained ${key}`);
  }

  const migrated = migrateComposition(
    {
      schemaVersion: 11,
      assets: [],
      keyboardCaptionSessions: [],
      clips: [legacy],
    },
    true,
    [],
  );
  for (const key of [
    'opacityEnabled',
    'opacity',
    'cornerRadius',
    'shadowSize',
    'shadowBlur',
    'shadowMode',
    'shadowColor',
    'shadowDirection',
    'backdropBlurEnabled',
    'backdropBlur',
  ]) {
    assert.equal(Object.hasOwn(migrated.clips[0], key), false, `legacy migration unexpectedly added ${key}`);
  }
});

test('accepts color layer radius and shadow presets shared by visual clips', () => {
  const fields = {
    cornerRadius: ['none', 'sm', 'md', 'lg', 42],
    shadowSize: ['none', 'sm', 'md', 'lg', 'custom'],
    shadowBlur: [0, 96],
    shadowMode: ['solid', 'adaptive'],
    shadowColor: ['#112233', '#112233cc'],
    shadowDirection: ['all', 'bottom', 'bottom-right', 'top-left'],
  };

  for (const [key, values] of Object.entries(fields)) {
    for (const value of values) {
      const normalized = normalizeComposition({
        schemaVersion: 14,
        assets: [],
        keyboardCaptionSessions: [],
        clips: [
          colorClip({
            opacityEnabled: false,
            opacity: 100,
            cornerRadius: 0,
            shadowSize: 'none',
            shadowBlur: 0,
            shadowMode: 'solid',
            shadowColor: '#000000',
            shadowDirection: 'all',
            backdropBlurEnabled: false,
            backdropBlur: 0,
            [key]: value,
          }),
        ],
      });
      assert.equal(normalized.clips[0][key], value, `${key} should accept ${String(value)}`);
    }
  }
});

test('rejects invalid color layer appearance values', () => {
  const invalidFields = [
    ['opacityEnabled', 'yes'],
    ['opacity', -1],
    ['opacity', 101],
    ['opacity', Number.NaN],
    ['opacity', '50'],
    ['cornerRadius', 'full'],
    ['cornerRadius', 'custom'],
    ['cornerRadius', -1],
    ['cornerRadius', 10_000],
    ['cornerRadius', Number.NaN],
    ['shadowSize', 'full'],
    ['shadowBlur', -1],
    ['shadowBlur', 97],
    ['shadowBlur', Number.NaN],
    ['shadowMode', 'soft'],
    ['shadowColor', '#fff'],
    ['shadowColor', 'transparent'],
    ['shadowDirection', 'top-right'],
    ['backdropBlurEnabled', 1],
    ['backdropBlur', -1],
    ['backdropBlur', 101],
    ['backdropBlur', Number.POSITIVE_INFINITY],
    ['backdropBlur', '50'],
  ];

  for (const [key, value] of invalidFields)
    assert.throws(
      () =>
        normalizeComposition({
          schemaVersion: 14,
          assets: [],
          keyboardCaptionSessions: [],
          clips: [colorClip({ [key]: value })],
        }),
      /Apparence de calque couleur invalide/,
      `${key} should reject ${String(value)}`,
    );
});

test('rejects invalid color layer fills', () => {
  const invalidFills = [
    null,
    { kind: 'color', color: '#fff' },
    { kind: 'gradient', gradient: { type: 'linear', angle: 0, stops: [] } },
    {
      kind: 'gradient',
      gradient: {
        type: 'radial',
        angle: 0,
        stops: [
          { id: 'start', position: 0, color: '#ffffff', alpha: 1 },
          { id: 'end', position: 1, color: '#000000', alpha: 2 },
        ],
      },
    },
  ];

  for (const fill of invalidFills)
    assert.throws(
      () =>
        normalizeComposition({
          schemaVersion: 14,
          assets: [],
          keyboardCaptionSessions: [],
          clips: [colorClip({ fill })],
        }),
      /remplissage|couleur|dégradé|étape/i,
    );
});

test('migrates a v11 color layer to the current schema without introducing an asset', () => {
  const migrated = migrateComposition(
    {
      schemaVersion: 11,
      assets: [],
      keyboardCaptionSessions: [],
      clips: [
        colorClip({
          id: 'legacy-color',
          trackId: 'legacy-color-track',
          fill: { kind: 'color', color: '#ffffff' },
        }),
      ],
    },
    true,
    [],
  );

  assert.equal(migrated.schemaVersion, 14);
  assert.deepEqual(migrated.clips[0].fill, { kind: 'color', color: '#ffffff' });
  assert.equal(migrated.clips[0].assetId, '');
  assert.equal(migrated.clips[0].trackId, 'legacy-color-track');
  assert.equal(migrated.clips[0].order, 0);
});

test('rejects malformed keyboard captions and invalid keyboard session markers', () => {
  const invalidCaptions = [
    keyboardCaption({ steps: [] }),
    keyboardCaption({ steps: [{ offsetMs: -1, modifiers: [], key: 'k' }] }),
    keyboardCaption({
      steps: [
        { offsetMs: 10, modifiers: [], key: 'k' },
        { offsetMs: 9, modifiers: [], key: 'c' },
      ],
    }),
    keyboardCaption({
      steps: [{ offsetMs: 0, modifiers: ['control', 'control'], key: 'k' }],
    }),
    keyboardCaption({
      steps: [{ offsetMs: 0, modifiers: ['unknown'], key: 'k' }],
    }),
    keyboardCaption({
      steps: [{ offsetMs: 0, modifiers: [], key: 'unknown' }],
    }),
    keyboardCaption({ recordedPlatform: 'android' }),
    keyboardCaption({ sourceSessionId: '' }),
  ];

  for (const caption of invalidCaptions)
    assert.throws(
      () =>
        normalizeComposition({
          schemaVersion: 14,
          assets: [],
          keyboardCaptionSessions: [],
          clips: [captionClip(caption)],
        }),
      /caption|étape|session|type/i,
    );

  assert.throws(
    () =>
      normalizeComposition({
        schemaVersion: 14,
        assets: [],
        keyboardCaptionSessions: [null],
        clips: [],
      }),
    /session|caption/i,
  );
});

test('rejects malformed and unknown composition schemas instead of returning an empty composition', () => {
  assert.throws(() => normalizeComposition({ media: [], layers: [] }), /schema|schéma|composition/i);
  assert.throws(() => normalizeComposition({ schemaVersion: 999, assets: [], clips: [] }), /version|schema|schéma/i);
  assert.throws(
    () => normalizeComposition({ schemaVersion: 1, assets: [], clips: 'invalid' }),
    /version|schema|schéma/i,
  );
});

test('migrates legacy composition fields and atomically persists the canonical editor state', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-migration-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Migration' });
  const directory = store.directoryFor(project.id);
  const manifestPath = path.join(directory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.editor = {
    composition: {
      schemaVersion: 1,
      assets: [
        {
          id: 'legacy-screen-asset',
          kind: 'video',
          name: 'Legacy screen',
          fileName: 'screen.mp4',
          durationMs: 1_000,
          width: 1920,
          height: 1080,
          origin: 'project',
        },
      ],
      clips: [
        visualClip('legacy-screen-asset', {
          id: 'legacy-screen',
          kind: 'screen',
          order: 0,
        }),
        {
          id: 'legacy-caption',
          kind: 'caption',
          name: 'Legacy caption',
          timelineStartMs: 0,
          timelineDurationMs: 1_000,
          sourceInMs: 0,
          sourceDurationMs: 1_000,
          playbackRate: 1,
          enabled: true,
          order: 1,
          caption: {
            sentences: [
              {
                id: 'sentence',
                text: 'Legacy caption',
                startMs: 0,
                endMs: 1_000,
                words: [],
              },
            ],
            style: {
              color: '#ffffff',
              fontSize: 42,
              shadowColor: '#000000',
              shadowBlur: 4,
              placement: 'bottom',
              boxColor: '#123456',
              boxPadding: 6,
              boxRadius: 8,
              backdropBlur: 22,
            },
          },
        },
      ],
    },
    zoom: { elements: [], generatedSessions: [] },
    presentation: {
      canvas: {
        preset: '21:9',
        width: 2520,
        height: 1080,
        showBackground: true,
      },
      selectedBackgroundId: null,
      background: null,
      blurPercent: 0,
      importedBackgrounds: [],
      cursorEffects: {
        left: {
          springEnabled: true,
          springIntensity: 50,
          rippleEnabled: true,
          rippleSize: 30,
          rippleColor: '#ff5a1f',
        },
        right: {
          springEnabled: true,
          springIntensity: 50,
          rippleEnabled: true,
          rippleSize: 30,
          rippleColor: '#6366f1',
        },
      },
      cursorMotion: {
        preset: 'smooth',
        smoothing: 0.67,
        springMassMultiplier: 1.29,
        motionBlur: 0.4,
      },
    },
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const migrated = store.editorState(project.id);
  assert.equal(migrated.schemaVersion, 3);
  assert.equal(migrated.composition.schemaVersion, 14);
  assert.deepEqual(migrated.composition.keyboardCaptionSessions, []);
  assert.deepEqual(migrated.presentation.canvas, {
    preset: '21:9',
    width: 2520,
    height: 1080,
    showBackground: true,
    transitions: { entry: null, exit: null },
  });

  const screen = migrated.composition.clips.find((clip) => clip.id === 'legacy-screen');
  assert.ok(screen);
  assert.equal(typeof screen.appearance, 'object');
  assert.equal(screen.isMirrored, false);
  assert.equal(screen.isMirroredY, false);

  const captionClip = migrated.composition.clips.find((clip) => clip.id === 'legacy-caption');
  assert.ok(captionClip);
  assert.equal(captionClip.caption.style.wrap, true);
  assert.equal(captionClip.caption.style.shape.blur, 22);
  assert.equal(Object.hasOwn(captionClip.caption.style, 'backdropBlur'), false);
  assert.equal(captionClip.caption.style.outlineColor, '#123456');
  assert.equal(captionClip.caption.style.outlineWidth, 6);
  assert.equal(captionClip.caption.style.extrusionDepth, 8);
  assert.equal(captionClip.caption.type, 'text');
  assert.equal(Object.hasOwn(captionClip.caption.style, 'boxColor'), false);
  assert.equal(Object.hasOwn(captionClip.caption.style, 'boxPadding'), false);
  assert.equal(Object.hasOwn(captionClip.caption.style, 'boxRadius'), false);

  const rewritten = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(rewritten.editor.schemaVersion, 3);
  assert.equal(rewritten.editor.composition.schemaVersion, 14);
  assert.deepEqual(rewritten.editor.composition.keyboardCaptionSessions, []);
  assert.equal(rewritten.editor.composition.clips[0].isMirroredY, false);
  assert.equal(fs.existsSync(`${manifestPath}.tmp`), false);
});

test('migrates v2 composition to v14 and records historical project sessions once', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-v2-migration-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'V2 migration' });
  const directory = store.directoryFor(project.id);
  const manifestPath = path.join(directory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.sessions = [
    { sessionId: 'session-old', relativePath: 'session-old' },
    { sessionId: 'session-new', relativePath: 'session-new' },
  ];
  const legacyText = textCaption();
  delete legacyText.type;
  manifest.editor = {
    schemaVersion: 2,
    composition: {
      schemaVersion: 2,
      assets: [],
      clips: [captionClip(legacyText)],
    },
    zoom: { elements: [], generatedSessions: [] },
    presentation: manifest.editor.presentation,
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const migrated = store.editorState(project.id);
  assert.equal(migrated.composition.schemaVersion, 14);
  assert.deepEqual(migrated.composition.keyboardCaptionSessions, ['session-old', 'session-new']);
  assert.equal(migrated.composition.clips[0].caption.type, 'text');

  const rewritten = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(rewritten.editor.schemaVersion, 3);
  assert.equal(rewritten.editor.composition.schemaVersion, 14);
  assert.deepEqual(rewritten.editor.composition.keyboardCaptionSessions, ['session-old', 'session-new']);
  assert.deepEqual(store.editorState(project.id).composition.keyboardCaptionSessions, ['session-old', 'session-new']);

  const direct = migrateComposition(
    {
      schemaVersion: 2,
      assets: [],
      clips: [captionClip({ ...textCaption(), type: undefined })],
    },
    true,
    ['session-old'],
  );
  assert.equal(direct.schemaVersion, 14);
  assert.deepEqual(direct.keyboardCaptionSessions, ['session-old']);
});

test('migrates a v11 composition inside the current editor envelope and rewrites the manifest', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-v11-envelope-migration-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'V11 envelope migration' });
  const manifestPath = path.join(store.directoryFor(project.id), 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const selection = {
    packId: 'builtin:macos',
    mode: 'automatic',
    cursorId: null,
  };

  manifest.editor = {
    ...manifest.editor,
    schemaVersion: 3,
    composition: { ...manifest.editor.composition, schemaVersion: 11 },
    presentation: {
      ...manifest.editor.presentation,
      cursor: { ...manifest.editor.presentation.cursor, selection },
    },
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const state = store.editorState(project.id);

  assert.equal(state.schemaVersion, 3);
  assert.equal(state.composition.schemaVersion, 14);
  assert.deepEqual(state.presentation.cursor.selection, selection);

  const rewritten = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(rewritten.editor.schemaVersion, 3);
  assert.equal(rewritten.editor.composition.schemaVersion, 14);
  assert.deepEqual(rewritten.editor.presentation.cursor.selection, selection);
});

test('migrates v11 caption backdrop blur into the grouped shape without losing it', () => {
  const legacyStyle = { ...captionStyle() };
  delete legacyStyle.shape;
  legacyStyle.backdropBlur = 27;

  const migrated = migrateComposition(
    {
      schemaVersion: 11,
      assets: [],
      keyboardCaptionSessions: [],
      clips: [captionClip(textCaption({ style: legacyStyle }))],
    },
    true,
    [],
  );

  assert.equal(migrated.schemaVersion, 14);
  assert.equal(migrated.clips[0].caption.style.shape.blur, 27);
  assert.equal(migrated.clips[0].caption.style.shape.padding, 0);
  assert.equal(Object.hasOwn(migrated.clips[0].caption.style, 'backdropBlur'), false);
});

test('migrates v5 captions to v14 with the historical typography defaults', () => {
  const migrated = migrateComposition(
    {
      schemaVersion: 5,
      assets: [],
      keyboardCaptionSessions: [],
      clips: [captionClip(textCaption())],
    },
    true,
    [],
  );

  assert.equal(migrated.schemaVersion, 14);
  assert.deepEqual(migrated.clips[0].caption.style, {
    fontFamily: 'sans-serif',
    fontWeight: 800,
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'center',
    lineHeight: 1.2,
    letterSpacing: 0,
    color: '#ffffff',
    fontSize: 42,
    wrap: true,
    shadowColor: '#000000',
    shadowBlur: 4,
    shape: {
      preset: 'rounded',
      radius: 35,
      color: '#000000',
      opacity: 0,
      blur: 0,
      padding: 30,
    },
    outlineColor: '#000000',
    outlineWidth: 6,
    extrusionDepth: 4,
    placement: 'bottom',
    wordHighlight: {
      enabled: false,
      displayMode: 'sentence',
      fill: 'solid',
      color: '#facc15',
      gradient: {
        type: 'linear',
        angle: 90,
        stops: [
          { id: 'highlight-start', position: 0, color: '#facc15', alpha: 1 },
          { id: 'highlight-end', position: 1, color: '#fb7185', alpha: 1 },
        ],
      },
      effect: 'pop',
      intensity: 55,
      inactiveOpacity: 72,
    },
  });
});

test('migrates v6 compositions by adding empty transitions before writing v14', () => {
  const asset = {
    id: 'asset-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 1_000,
    width: 1920,
    height: 1080,
    origin: 'project',
  };
  const legacyClip = visualClip(asset.id);
  delete legacyClip.transitions;
  const migrated = migrateComposition({ schemaVersion: 6, assets: [asset], clips: [legacyClip] }, true, []);
  assert.equal(migrated.schemaVersion, 14);
  assert.deepEqual(migrated.clips[0].transitions, { entry: null, exit: null });
});

test('migrates v7 webcam clips to v14 custom presets without changing their render fields', () => {
  const asset = {
    id: 'asset-camera',
    kind: 'video',
    name: 'Camera recording',
    fileName: 'camera.mp4',
    durationMs: 1_000,
    width: 1_280,
    height: 720,
    origin: 'project',
  };
  const camera = webcamClip(asset.id, {
    groupId: 'recording-segment',
    appearance: {
      ...visualClip(asset.id).appearance,
      cornerRadius: 27,
      shadowSize: 'custom',
      shadowBlur: 33,
      shadowMode: 'adaptive',
      shadowColor: '#102030',
      shadowDirection: 'top-left',
      borderEnabled: true,
      borderColor: '#405060',
      borderWidth: 3,
      frame: 'safari',
      frameTitle: 'Camera',
      frameColor: '#708090',
      frameShowMenu: false,
      frameShowScrollbars: false,
      frameChromeScale: 1.2,
    },
  });
  const screen = visualClip(asset.id, {
    id: 'screen',
    kind: 'screen',
    trackId: 'screen-track',
    groupId: 'recording-segment',
  });
  const migrated = migrateComposition(
    {
      schemaVersion: 7,
      assets: [asset],
      keyboardCaptionSessions: [],
      clips: [screen, camera],
    },
    true,
    [],
  );
  const migratedCamera = migrated.clips.find((clip) => clip.kind === 'webcam');

  assert.equal(migrated.schemaVersion, 14);
  assert.equal(migratedCamera.cameraLayoutPreset, 'custom');
  assert.equal(migratedCamera.cameraFramingPreset, 'custom');
  assert.equal(migratedCamera.cameraSplitRatio, 0.5);
  assert.equal(migratedCamera.cameraSplitPadding, 0);
  assert.deepEqual(migratedCamera.transform, camera.transform);
  assert.deepEqual(migratedCamera.crop, camera.crop);
  assert.deepEqual(migratedCamera.appearance, camera.appearance);
  assert.equal(migratedCamera.isMirrored, true);
  assert.equal(migratedCamera.isMirroredY, true);
  assert.deepEqual(migratedCamera.transitions, camera.transitions);
  assert.deepEqual(migrated.clips.find((clip) => clip.id === 'screen').transform, screen.transform);
});

test('migrates v8 compositions to v14 while preserving freeze-frame source times', () => {
  const asset = {
    id: 'asset-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 2_000,
    width: 1_920,
    height: 1_080,
    origin: 'project',
  };
  const source = visualClip(asset.id, {
    id: 'held-video',
    sourceInMs: 500,
    sourceDurationMs: 1_000,
    freezeFrameSourceMs: 500,
  });
  const migrated = migrateComposition(
    {
      schemaVersion: 8,
      assets: [asset],
      keyboardCaptionSessions: [],
      clips: [source],
    },
    true,
    [],
  );

  assert.equal(migrated.schemaVersion, 14);
  assert.equal(migrated.clips[0].freezeFrameSourceMs, 500);
  assert.equal(migrated.clips[0].trackId, source.trackId);
  assert.deepEqual(migrated.clips[0].transitions, source.transitions);
});

test('migrates v9 compositions to v14 by removing keyboard caption session false markers', () => {
  const migrated = migrateComposition(
    {
      schemaVersion: 9,
      assets: [],
      keyboardCaptionSessions: ['session-stale', 'session-live', 'session-missing', 'session-live'],
      clips: [
        captionClip(keyboardCaption({ sourceSessionId: 'session-live' }), {
          id: 'keyboard-live',
          order: 0,
        }),
        captionClip(keyboardCaption({ sourceSessionId: 'session-without-marker' }), {
          id: 'keyboard-without-marker',
          order: 1,
        }),
        captionClip(textCaption(), { id: 'text-caption', order: 2 }),
      ],
    },
    true,
    [],
  );

  assert.equal(migrated.schemaVersion, 14);
  assert.deepEqual(migrated.keyboardCaptionSessions, ['session-live']);
});

test('migrates v9 keyboard caption markers only when the matching keyboard caption still exists', () => {
  const migrated = migrateComposition(
    {
      schemaVersion: 9,
      assets: [],
      keyboardCaptionSessions: ['session-text-only', 'session-keyboard'],
      clips: [
        captionClip(textCaption(), { id: 'text-caption', order: 0 }),
        captionClip(keyboardCaption({ sourceSessionId: 'session-keyboard' }), {
          id: 'keyboard-caption',
          order: 1,
        }),
      ],
    },
    true,
    [],
  );

  assert.equal(migrated.schemaVersion, 14);
  assert.deepEqual(migrated.keyboardCaptionSessions, ['session-keyboard']);
});

test('migrates v10 captions to v14 without persisting keyboard caption custom text', () => {
  const keyboard = keyboardCaption({
    style: canonicalCaptionStyle({
      color: '#123456',
      customText: 'Old keyboard caption text',
    }),
  });
  const ordinary = textCaption({
    style: canonicalCaptionStyle({
      color: '#654321',
      customText: 'Keep this ordinary caption text',
    }),
  });
  const migrated = migrateComposition(
    {
      schemaVersion: 10,
      assets: [],
      keyboardCaptionSessions: ['session-keyboard'],
      clips: [
        captionClip(keyboard, { id: 'keyboard-caption', order: 0 }),
        captionClip(ordinary, { id: 'ordinary-caption', order: 1 }),
      ],
    },
    true,
    [],
  );

  assert.equal(migrated.schemaVersion, 14);
  const migratedKeyboard = migrated.clips.find((clip) => clip.id === 'keyboard-caption');
  const migratedOrdinary = migrated.clips.find((clip) => clip.id === 'ordinary-caption');
  assert.ok(migratedKeyboard);
  assert.ok(migratedOrdinary);
  assert.deepEqual(migratedKeyboard.caption.steps, keyboard.steps);
  assert.deepEqual(migratedKeyboard.caption.style, canonicalCaptionStyle({ color: '#123456' }));
  assert.equal(Object.hasOwn(migratedKeyboard.caption.style, 'customText'), false);
  assert.equal(migratedOrdinary.caption.style.customText, 'Keep this ordinary caption text');
});

test('normalizes a v14 webcam with omitted presets to custom while rejecting explicit invalid values', () => {
  const asset = {
    id: 'asset-camera',
    kind: 'video',
    name: 'Camera recording',
    fileName: 'camera.mp4',
    durationMs: 1_000,
    width: 1_280,
    height: 720,
    origin: 'project',
  };
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [webcamClip(asset.id)],
  });
  const camera = normalized.clips.find((clip) => clip.kind === 'webcam');

  assert.equal(camera.cameraLayoutPreset, 'custom');
  assert.equal(camera.cameraFramingPreset, 'custom');
  assert.equal(camera.cameraSplitRatio, 0.5);
  assert.equal(camera.cameraSplitPadding, 0);
  assert.deepEqual(camera.transform, {
    x: 0.17,
    y: 0.23,
    width: 0.31,
    height: 0.27,
  });
  assert.deepEqual(camera.crop, {
    x: 0.11,
    y: 0.07,
    width: 0.73,
    height: 0.81,
  });

  assert.throws(
    () =>
      normalizeComposition({
        schemaVersion: 14,
        assets: [asset],
        keyboardCaptionSessions: [],
        clips: [
          webcamClip(asset.id, {
            cameraLayoutPreset: 'invalid',
            cameraFramingPreset: 'fill',
          }),
        ],
      }),
    /preset|caméra/i,
  );
  assert.throws(
    () =>
      normalizeComposition({
        schemaVersion: 14,
        assets: [asset],
        keyboardCaptionSessions: [],
        clips: [
          webcamClip(asset.id, {
            cameraLayoutPreset: 'split-left',
            cameraFramingPreset: 'fill',
            cameraSplitRatio: 1,
          }),
        ],
      }),
    /répartition|caméra/i,
  );
  assert.throws(
    () =>
      normalizeComposition({
        schemaVersion: 14,
        assets: [asset],
        keyboardCaptionSessions: [],
        clips: [
          webcamClip(asset.id, {
            cameraLayoutPreset: 'split-left',
            cameraFramingPreset: 'fill',
            cameraSplitPadding: 0.2,
          }),
        ],
      }),
    /espacement|caméra/i,
  );
  assert.throws(
    () =>
      normalizeComposition({
        schemaVersion: 14,
        assets: [asset],
        keyboardCaptionSessions: [],
        clips: [
          webcamClip(asset.id, {
            cameraLayoutPreset: 'fullscreen',
            cameraFramingPreset: 'invalid',
          }),
        ],
      }),
    /preset|caméra/i,
  );
});

test('normalizes valid freeze-frame source times and rejects invalid or image freeze values', () => {
  const asset = {
    id: 'asset-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 2_000,
    width: 1_920,
    height: 1_080,
    origin: 'project',
  };
  const normalized = normalizeComposition({
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [
      visualClip(asset.id, {
        id: 'held-video',
        sourceInMs: 500,
        sourceDurationMs: 1_000,
        freezeFrameSourceMs: 500,
      }),
      webcamClip(asset.id, {
        id: 'held-webcam',
        timelineStartMs: 1_000,
        sourceInMs: 250,
        sourceDurationMs: 1_000,
        freezeFrameSourceMs: 250,
      }),
    ],
  });

  assert.equal(normalized.clips.find((clip) => clip.id === 'held-video').freezeFrameSourceMs, 500);
  assert.equal(normalized.clips.find((clip) => clip.id === 'held-webcam').freezeFrameSourceMs, 250);

  const invalid = [
    visualClip(asset.id, {
      id: 'before-source',
      sourceInMs: 500,
      sourceDurationMs: 1_000,
      freezeFrameSourceMs: 499,
    }),
    visualClip(asset.id, {
      id: 'after-source',
      sourceInMs: 500,
      sourceDurationMs: 1_000,
      freezeFrameSourceMs: 1_501,
    }),
    visualClip(asset.id, { id: 'not-a-time', freezeFrameSourceMs: Number.NaN }),
  ];
  for (const clip of invalid)
    assert.throws(
      () =>
        normalizeComposition({
          schemaVersion: 14,
          assets: [asset],
          keyboardCaptionSessions: [],
          clips: [clip],
        }),
      /figée|freeze|image/i,
    );

  const imageAsset = {
    ...asset,
    id: 'asset-image',
    kind: 'image',
    fileName: 'image.png',
  };
  assert.throws(
    () =>
      normalizeComposition({
        schemaVersion: 14,
        assets: [imageAsset],
        keyboardCaptionSessions: [],
        clips: [
          visualClip(imageAsset.id, {
            id: 'image-hold',
            kind: 'image',
            freezeFrameSourceMs: 100,
          }),
        ],
      }),
    /figée|freeze|image/i,
  );
});

test('migrates and persists omitted camera presets when opening a v9 project', () => {
  const { directory: root } = setup();
  const store = createProjectStore(root);
  const project = store.create({ name: 'Incomplete v9 camera presets' });
  const source = path.join(root, 'camera.mp4');
  fs.writeFileSync(source, 'camera');
  const imported = store.importEditorMedia(project.id, {
    kind: 'video',
    source,
  });
  const projectDirectory = store.directoryFor(project.id);
  const manifestPath = path.join(projectDirectory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const asset = { ...imported, durationMs: 1_000, width: 1_280, height: 720 };
  manifest.editor.composition = {
    schemaVersion: 9,
    assets: [asset],
    keyboardCaptionSessions: [],
    clips: [webcamClip(asset.id)],
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const opened = store.editorState(project.id);
  const openedCamera = opened.composition.clips.find((clip) => clip.kind === 'webcam');
  assert.equal(openedCamera.cameraLayoutPreset, 'custom');
  assert.equal(openedCamera.cameraFramingPreset, 'custom');

  const persisted = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const persistedCamera = persisted.editor.composition.clips.find((clip) => clip.kind === 'webcam');
  assert.equal(persistedCamera.cameraLayoutPreset, 'custom');
  assert.equal(persistedCamera.cameraFramingPreset, 'custom');
});

test('rejects unknown camera presets in a canonical v14 webcam clip', () => {
  const asset = {
    id: 'asset-camera',
    kind: 'video',
    name: 'Camera recording',
    fileName: 'camera.mp4',
    durationMs: 1_000,
    width: 1_280,
    height: 720,
    origin: 'project',
  };
  assert.throws(
    () =>
      normalizeComposition({
        schemaVersion: 14,
        assets: [asset],
        keyboardCaptionSessions: [],
        clips: [
          webcamClip(asset.id, {
            cameraLayoutPreset: 'invalid',
            cameraFramingPreset: 'fill',
          }),
        ],
      }),
    /preset|caméra/i,
  );
});

test('validates canonical transition presets, durations, domains, and edge budget', () => {
  const asset = {
    id: 'asset-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 1_000,
    width: 1920,
    height: 1080,
    origin: 'project',
  };
  const canonical = (clip) =>
    normalizeComposition({
      schemaVersion: 14,
      assets: [asset],
      clips: [clip],
      keyboardCaptionSessions: [],
    });
  const valid = visualClip(asset.id, {
    transitions: {
      entry: {
        preset: { kind: 'slide', direction: 'left' },
        durationMs: 250,
        easingPower: 1,
      },
      exit: {
        preset: { kind: 'zoom', direction: 'out' },
        durationMs: 250,
        easingPower: 5,
      },
    },
  });
  assert.deepEqual(canonical(valid).clips[0].transitions, valid.transitions);
  for (const easingPower of [0, 6, 1.5]) {
    assert.throws(
      () =>
        canonical(
          visualClip(asset.id, {
            transitions: {
              entry: { preset: { kind: 'fade' }, durationMs: 100, easingPower },
              exit: null,
            },
          }),
        ),
      /puissance|power|transition/i,
    );
  }
  assert.throws(
    () =>
      canonical(
        visualClip(asset.id, {
          transitions: {
            entry: {
              preset: { kind: 'slide', direction: 'diagonal' },
              durationMs: 100,
            },
            exit: null,
          },
        }),
      ),
    /Direction|transition/i,
  );
  assert.throws(
    () =>
      canonical(
        visualClip(asset.id, {
          transitions: {
            entry: { preset: { kind: 'fade', extra: true }, durationMs: 100 },
            exit: null,
          },
        }),
      ),
    /paramètres|preset|transition/i,
  );
  assert.throws(
    () =>
      canonical(
        visualClip(asset.id, {
          transitions: {
            entry: { preset: { kind: 'fade' }, durationMs: 101.5 },
            exit: null,
          },
        }),
      ),
    /transition|durée/i,
  );
  assert.throws(
    () =>
      normalizeComposition({
        schemaVersion: 14,
        assets: [
          asset,
          {
            ...asset,
            id: 'asset-audio',
            kind: 'audio',
            fileName: 'audio.wav',
            width: null,
            height: null,
          },
        ],
        clips: [
          audioClip('asset-audio', {
            transitions: {
              entry: {
                preset: { kind: 'slide', direction: 'left' },
                durationMs: 100,
              },
              exit: null,
            },
          }),
        ],
        keyboardCaptionSessions: [],
      }),
    /preset|transition/i,
  );
  assert.throws(
    () =>
      canonical(
        visualClip(asset.id, {
          transitions: {
            entry: { preset: { kind: 'fade' }, durationMs: 600 },
            exit: { preset: { kind: 'blur' }, durationMs: 600 },
          },
        }),
      ),
    /durée|transition/i,
  );
});

test('preserves every categorized GPU transition through clip normalization and JSON reopening', () => {
  const kinds = [
    'fade-black',
    'fade-white',
    'cross-zoom',
    'zoom-bounce',
    'split',
    'push-panels',
    'sliding-panels',
    'circle-reveal',
    'diamond-wipe',
    'linear-wipe',
    'gradient-wipe',
    'whip-pan',
    'push',
    'camera-shake',
    'rgb-split',
    'digital-glitch',
    'pixel-blocks',
  ];
  const presets = [
    ...kinds.map((kind) => ({ kind })),
    ...['dip-color', 'color-fade', 'color-flash'].map((kind) => ({ kind, color: '#A1b2C3' })),
  ];
  const asset = {
    id: 'gpu-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 1000,
    width: 1920,
    height: 1080,
    origin: 'project',
  };
  for (const preset of presets) {
    const transitions = {
      entry: { preset, durationMs: 300, easingPower: 1 },
      exit: { preset, durationMs: 200, easingPower: 5 },
    };
    const initial = { ...emptyComposition(), assets: [asset], clips: [visualClip(asset.id, { transitions })] };
    const normalized = normalizeComposition(initial);
    assert.deepEqual(normalized.clips[0].transitions, transitions, preset.kind);
    assert.deepEqual(
      normalizeComposition(JSON.parse(JSON.stringify(normalized))).clips[0].transitions,
      transitions,
      preset.kind,
    );
    assert.deepEqual(initial.clips[0].transitions, transitions, 'normalization must not change the authoring input');
  }
});

test('rejects GPU transition colors outside explicit hex6 and visual presets on audio clips', () => {
  const asset = {
    id: 'gpu-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 1000,
    width: 1920,
    height: 1080,
    origin: 'project',
  };
  const canonical = (preset) =>
    normalizeComposition({
      ...emptyComposition(),
      assets: [asset],
      clips: [visualClip(asset.id, { transitions: { entry: { preset, durationMs: 200 }, exit: null } })],
    });
  for (const kind of ['dip-color', 'color-fade', 'color-flash']) {
    for (const color of [undefined, null, '', '#fff', '#ffffffff', 'red', '#GG0000', 42]) {
      assert.throws(() => canonical({ kind, color }), /preset|transition|couleur|color/i, `${kind}: ${String(color)}`);
    }
  }
  const audio = { ...asset, id: 'gpu-audio', kind: 'audio', fileName: 'audio.wav', width: null, height: null };
  for (const kind of [
    'fade-black',
    'cross-zoom',
    'split',
    'circle-reveal',
    'gradient-wipe',
    'whip-pan',
    'digital-glitch',
  ]) {
    assert.throws(
      () =>
        normalizeComposition({
          ...emptyComposition(),
          assets: [audio],
          clips: [audioClip(audio.id, { transitions: { entry: { preset: { kind }, durationMs: 200 }, exit: null } })],
        }),
      /preset|transition/i,
    );
  }
});

test('persists categorized GPU canvas transitions without changing their color, timing or easing', (context) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'beam-gpu-canvas-transitions-'));
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const store = createProjectStore(root);
  const project = store.create({ name: 'GPU canvas transitions' });
  const kinds = [
    'fade-black',
    'fade-white',
    'cross-zoom',
    'zoom-bounce',
    'split',
    'push-panels',
    'sliding-panels',
    'circle-reveal',
    'diamond-wipe',
    'linear-wipe',
    'gradient-wipe',
    'whip-pan',
    'push',
    'camera-shake',
    'rgb-split',
    'digital-glitch',
    'pixel-blocks',
  ];
  const presets = [
    ...kinds.map((kind) => ({ kind })),
    ...['dip-color', 'color-fade', 'color-flash'].map((kind) => ({ kind, color: '#A1b2C3' })),
  ];
  for (const preset of presets) {
    const state = store.editorState(project.id);
    const transitions = {
      entry: { preset, durationMs: 250, easingPower: 2 },
      exit: { preset, durationMs: 350, easingPower: 4 },
    };
    state.presentation.canvas = { ...state.presentation.canvas, transitions };
    const saved = store.saveEditorState(project.id, state);
    assert.deepEqual(saved.presentation.canvas.transitions, transitions, preset.kind);
    assert.deepEqual(store.editorState(project.id).presentation.canvas.transitions, transitions, preset.kind);
  }
});

test('preserves every supported non-custom canvas preset through editor-state persistence', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-canvas-presets-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Canvas presets' });
  const expected = {
    '3:4': [1080, 1440],
    '4:3': [1440, 1080],
    '21:9': [2520, 1080],
  };

  for (const [preset, [width, height]] of Object.entries(expected)) {
    const state = store.editorState(project.id);
    state.presentation.canvas = { preset, width, height, showBackground: true };
    const saved = store.saveEditorState(project.id, state);
    const loaded = store.editorState(project.id);
    assert.equal(saved.presentation.canvas.preset, preset);
    assert.deepEqual(loaded.presentation.canvas, {
      preset,
      width,
      height,
      showBackground: true,
      transitions: { entry: null, exit: null },
    });
  }
});

test('persists and normalizes global canvas transitions without changing legacy canvas fields', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-canvas-transitions-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Canvas transitions' });
  const state = store.editorState(project.id);
  const transitions = {
    entry: { preset: { kind: 'fade' }, durationMs: 750 },
    exit: { preset: { kind: 'slide', direction: 'left' }, durationMs: 1_250 },
  };
  state.presentation.canvas = {
    ...state.presentation.canvas,
    preset: 'custom',
    width: 1280,
    height: 720,
    showBackground: true,
    transitions,
  };

  const saved = store.saveEditorState(project.id, state);
  assert.deepEqual(saved.presentation.canvas, {
    preset: 'custom',
    width: 1280,
    height: 720,
    showBackground: true,
    transitions,
  });
  assert.deepEqual(store.editorState(project.id).presentation.canvas, saved.presentation.canvas);

  const manifestPath = path.join(store.directoryFor(project.id), 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.editor.presentation.canvas.transitions = {
    entry: {
      preset: { kind: 'slide', direction: 'diagonal' },
      durationMs: 300,
    },
    exit: { preset: { kind: 'fade' }, durationMs: 6_000 },
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const normalized = store.editorState(project.id);
  assert.deepEqual(normalized.presentation.canvas.transitions, {
    entry: null,
    exit: { preset: { kind: 'fade' }, durationMs: 5_000 },
  });
  assert.deepEqual(normalized.presentation.canvas, {
    preset: 'custom',
    width: 1280,
    height: 720,
    showBackground: true,
    transitions: {
      entry: null,
      exit: { preset: { kind: 'fade' }, durationMs: 5_000 },
    },
  });
});

test('persists easing power on clip and Canvas transitions while keeping old records without it valid', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-easing-power-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Easing power' });
  const source = path.join(root, 'clip.mp4');
  fs.writeFileSync(source, 'video');
  const asset = store.importEditorMedia(project.id, { kind: 'video', source });
  const state = store.editorState(project.id);
  const transitions = {
    entry: { preset: { kind: 'fade' }, durationMs: 200, easingPower: 1 },
    exit: { preset: { kind: 'fade' }, durationMs: 300, easingPower: 5 },
  };
  state.composition = {
    schemaVersion: 14,
    keyboardCaptionSessions: [],
    assets: [{ ...asset, durationMs: 1_000 }],
    clips: [visualClip(asset.id, { transitions })],
  };
  state.presentation.canvas = { ...state.presentation.canvas, transitions };

  const saved = store.saveEditorState(project.id, state);
  assert.deepEqual(saved.composition.clips[0].transitions, transitions);
  assert.deepEqual(saved.presentation.canvas.transitions, transitions);
  assert.deepEqual(store.editorState(project.id).composition.clips[0].transitions, transitions);
  assert.deepEqual(store.editorState(project.id).presentation.canvas.transitions, transitions);

  const legacy = store.editorState(project.id);
  delete legacy.composition.clips[0].transitions.entry.easingPower;
  delete legacy.composition.clips[0].transitions.exit.easingPower;
  delete legacy.presentation.canvas.transitions.entry.easingPower;
  delete legacy.presentation.canvas.transitions.exit.easingPower;
  const legacySaved = store.saveEditorState(project.id, legacy);
  assert.deepEqual(legacySaved.composition.clips[0].transitions, {
    entry: { preset: { kind: 'fade' }, durationMs: 200 },
    exit: { preset: { kind: 'fade' }, durationMs: 300 },
  });
  assert.deepEqual(legacySaved.presentation.canvas.transitions, {
    entry: { preset: { kind: 'fade' }, durationMs: 200 },
    exit: { preset: { kind: 'fade' }, durationMs: 300 },
  });
});

test('rejects an unknown persisted composition version without replacing it with an empty composition', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-unknown-schema-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Unknown schema' });
  const directory = store.directoryFor(project.id);
  const manifestPath = path.join(directory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.editor.composition = { schemaVersion: 999, assets: [], clips: [] };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  assert.throws(() => store.editorState(project.id), /version|schema|schéma/i);
  const unchanged = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(unchanged.editor.composition.schemaVersion, 999);
});

test('materializes project and recording assets without persisting runtime URLs', () => {
  const { directory } = setup();
  fs.mkdirSync(path.join(directory, 'media'));
  fs.writeFileSync(path.join(directory, 'media', 'video.mp4'), 'video');
  const composition = normalizeComposition({
    schemaVersion: 14,
    keyboardCaptionSessions: [],
    assets: [
      {
        id: 'asset-video',
        kind: 'video',
        name: 'Video',
        fileName: 'video.mp4',
        durationMs: 1_000,
        width: 1920,
        height: 1080,
        origin: 'project',
      },
    ],
    clips: [visualClip('asset-video')],
  });
  const materialized = materializeComposition(
    directory,
    composition,
    () => null,
    () => 'project-media://asset/video',
  );
  assert.equal(materialized.assets[0].src, 'project-media://asset/video');
  assert.equal(Object.hasOwn(composition.assets[0], 'src'), false);
});

test('prunes only project media that is no longer referenced', () => {
  const { directory } = setup();
  fs.mkdirSync(path.join(directory, 'media'));
  fs.writeFileSync(path.join(directory, 'media', 'unused.mp4'), 'video');
  const previous = {
    schemaVersion: 14,
    keyboardCaptionSessions: [],
    assets: [
      {
        id: 'unused',
        kind: 'video',
        name: 'Unused',
        fileName: 'unused.mp4',
        durationMs: 1_000,
        width: 1,
        height: 1,
        origin: 'project',
      },
    ],
    clips: [visualClip('unused')],
  };
  pruneProjectMedia(directory, previous, emptyComposition());
  assert.equal(fs.existsSync(path.join(directory, 'media', 'unused.mp4')), false);
});

test('persists and reads one atomic editor state', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-state-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'State' });
  const source = path.join(root, 'clip.mp4');
  fs.writeFileSync(source, 'video');
  const asset = store.importEditorMedia(project.id, { kind: 'video', source });
  const composition = {
    schemaVersion: 14,
    keyboardCaptionSessions: [],
    assets: [{ ...asset, durationMs: 1_000 }],
    clips: [visualClip(asset.id)],
  };
  const saved = store.saveEditorState(project.id, {
    schemaVersion: 3,
    composition,
    zoom: { elements: [], generatedSessions: [] },
    presentation: {
      canvas: {
        preset: '16:9',
        width: 1920,
        height: 1080,
        showBackground: true,
      },
      selectedBackgroundId: null,
      background: null,
      blurPercent: 0,
      importedBackgrounds: [],
      cursor: cursorPresentation({
        preset: 'custom',
        smoothing: 0.55,
        springMassMultiplier: 1.1,
        motionBlur: 0.2,
        stopSpringEnabled: false,
        stopSpringStrength: 0.8,
      }),
    },
  });
  assert.equal(saved.schemaVersion, 3);
  assert.equal(saved.composition.clips[0].id, 'clip-video');
  assert.match(saved.composition.assets[0].src, /^project-media:/);
  assert.deepEqual(saved.presentation.canvas, {
    preset: '16:9',
    width: 1920,
    height: 1080,
    showBackground: true,
    transitions: { entry: null, exit: null },
  });
  assert.deepEqual(saved.presentation.cursor.motion, {
    preset: 'custom',
    smoothing: 0.55,
    springMassMultiplier: 1.1,
    motionBlur: 0.2,
    stopSpringEnabled: false,
    stopSpringStrength: 0.8,
  });
});

test('returns opaque project-media URLs for editor session assets', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-media-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Opaque media' });
  const directory = store.directoryFor(project.id);
  const sessionId = 'session-opaque';
  const sessionDirectory = path.join(directory, 'sessions', sessionId);
  const screenDirectory = path.join(sessionDirectory, 'screen');
  fs.mkdirSync(screenDirectory, { recursive: true });
  fs.writeFileSync(path.join(screenDirectory, 'capture.mp4'), 'video');
  fs.writeFileSync(
    path.join(sessionDirectory, 'manifest.json'),
    JSON.stringify({
      tracks: [
        {
          segments: [{ path: 'screen/capture.mp4', startMs: 0, durationMs: 1_000 }],
        },
      ],
    }),
  );

  const manifestPath = path.join(directory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.sessions = [{ sessionId, relativePath: path.join('sessions', sessionId) }];
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const data = store.editorData(project.id);
  assert.ok(data);
  const segmentSrc = data.tracks[0].assets[0].src;
  assert.match(segmentSrc, /^project-media:/);
  assert.doesNotMatch(segmentSrc, /^file:/);
  assert.match(data.videoSrc, /^project-media:/);
  assert.doesNotMatch(data.videoSrc, /^file:/);
  assert.equal(data.videoSessionPath, 'screen/capture.mp4');
});

test('repairs legacy screen primary paths while preserving the edited clip', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-legacy-screen-path-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Legacy screen path' });
  const directory = store.directoryFor(project.id);
  const sessionId = 'session-legacy';
  const sessionDirectory = path.join(directory, 'sessions', sessionId);
  const screenDirectory = path.join(sessionDirectory, 'screen');
  const segmentPath = path.join(screenDirectory, 'segment-0001.mp4');
  fs.mkdirSync(screenDirectory, { recursive: true });
  fs.writeFileSync(segmentPath, 'video');
  fs.writeFileSync(path.join(sessionDirectory, 'manifest.json'), JSON.stringify({ sessionId, tracks: [] }));

  const assetId = `session:${sessionId}:screen:primary`;
  const clip = visualClip(assetId, {
    id: 'screen',
    kind: 'screen',
    name: 'Trimmed legacy screen',
    trackId: 'legacy-screen-track',
    timelineStartMs: 320,
    timelineDurationMs: 760,
    sourceInMs: 480,
    sourceDurationMs: 760,
    enabled: false,
    order: 42,
    transform: { x: 0.13, y: 0.17, width: 0.71, height: 0.69 },
    isMirrored: true,
    isMirroredY: true,
  });
  const manifestPath = path.join(directory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.sessions = [{ sessionId, relativePath: path.join('sessions', sessionId) }];
  manifest.editor = {
    ...manifest.editor,
    schemaVersion: 3,
    composition: {
      schemaVersion: 14,
      assets: [
        {
          id: assetId,
          kind: 'video',
          name: 'Screen recording',
          fileName: null,
          durationMs: 2_000,
          width: null,
          height: null,
          src: '',
          origin: 'session',
          sessionId,
          sessionPath: 'screen/primary',
        },
      ],
      clips: [clip],
      keyboardCaptionSessions: [],
    },
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const state = store.editorState(project.id);
  const repairedAsset = state.composition.assets.find((asset) => asset.id === assetId);
  const repairedClip = state.composition.clips.find((candidate) => candidate.id === 'screen');

  assert.ok(repairedAsset);
  assert.equal(repairedAsset.id, assetId);
  assert.equal(repairedAsset.sessionPath, 'screen/segment-0001.mp4');
  assert.match(repairedAsset.src, /^project-media:\/\/asset\//);
  assert.equal(store.mediaFileForUrl(repairedAsset.src), segmentPath);
  assert.ok(repairedClip);
  assert.equal(repairedClip.assetId, assetId);
  assert.equal(repairedClip.name, clip.name);
  assert.equal(repairedClip.timelineStartMs, clip.timelineStartMs);
  assert.equal(repairedClip.timelineDurationMs, clip.timelineDurationMs);
  assert.equal(repairedClip.sourceInMs, clip.sourceInMs);
  assert.equal(repairedClip.sourceDurationMs, clip.sourceDurationMs);
  assert.equal(repairedClip.enabled, clip.enabled);
  assert.equal(repairedClip.trackId, clip.trackId);
  assert.deepEqual(repairedClip.transform, clip.transform);
  assert.deepEqual(repairedClip.appearance, clip.appearance);
  assert.equal(repairedClip.isMirrored, clip.isMirrored);
  assert.equal(repairedClip.isMirroredY, clip.isMirroredY);

  const rewritten = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(rewritten.editor.composition.assets[0].id, assetId);
  assert.equal(rewritten.editor.composition.assets[0].sessionPath, 'screen/segment-0001.mp4');
  assert.equal(rewritten.editor.composition.clips[0].assetId, assetId);
  assert.equal(rewritten.editor.composition.clips[0].timelineStartMs, clip.timelineStartMs);
  assert.equal(rewritten.editor.composition.clips[0].timelineDurationMs, clip.timelineDurationMs);
});

const createLegacyPrimaryPathFixture = (screenFiles = []) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-legacy-primary-path-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Legacy primary path' });
  const directory = store.directoryFor(project.id);
  const sessionId = 'session-legacy-primary';
  const sessionDirectory = path.join(directory, 'sessions', sessionId);
  const screenDirectory = path.join(sessionDirectory, 'screen');
  fs.mkdirSync(screenDirectory, { recursive: true });
  for (const file of screenFiles) fs.writeFileSync(path.join(screenDirectory, file), 'video');
  fs.writeFileSync(path.join(sessionDirectory, 'manifest.json'), JSON.stringify({ sessionId, tracks: [] }));

  const assetId = `session:${sessionId}:screen:primary`;
  const clip = visualClip(assetId, {
    id: 'screen',
    kind: 'screen',
    name: 'Legacy screen',
    trackId: 'legacy-screen-track',
    timelineStartMs: 320,
    timelineDurationMs: 760,
    sourceInMs: 480,
    sourceDurationMs: 760,
  });
  const manifestPath = path.join(directory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.sessions = [{ sessionId, relativePath: path.join('sessions', sessionId) }];
  manifest.editor = {
    ...manifest.editor,
    schemaVersion: 3,
    composition: {
      schemaVersion: 14,
      assets: [
        {
          id: assetId,
          kind: 'video',
          name: 'Screen recording',
          fileName: null,
          durationMs: 2_000,
          width: null,
          height: null,
          src: '',
          origin: 'session',
          sessionId,
          sessionPath: 'screen/primary',
        },
      ],
      clips: [clip],
      keyboardCaptionSessions: [],
    },
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return { store, project, assetId, clip, manifestPath, screenDirectory };
};

test('keeps a real legacy screen primary path unchanged', () => {
  const fixture = createLegacyPrimaryPathFixture(['primary']);
  const state = fixture.store.editorState(fixture.project.id);
  const asset = state.composition.assets.find((candidate) => candidate.id === fixture.assetId);

  assert.ok(asset);
  assert.equal(asset.sessionPath, 'screen/primary');
  assert.match(asset.src, /^project-media:\/\/asset\//);
  assert.equal(fixture.store.mediaFileForUrl(asset.src), path.join(fixture.screenDirectory, 'primary'));
  assert.equal(state.composition.clips[0].assetId, fixture.assetId);

  const rewritten = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  assert.equal(rewritten.editor.composition.assets[0].sessionPath, 'screen/primary');
});

test('keeps an unavailable legacy screen primary path and clip unchanged', () => {
  const fixture = createLegacyPrimaryPathFixture();
  const state = fixture.store.editorState(fixture.project.id);
  const asset = state.composition.assets.find((candidate) => candidate.id === fixture.assetId);
  const clip = state.composition.clips.find((candidate) => candidate.id === 'screen');

  assert.ok(asset);
  assert.equal(asset.sessionPath, 'screen/primary');
  assert.equal(asset.src, '');
  assert.ok(clip);
  assert.equal(clip.assetId, fixture.assetId);
  assert.equal(clip.timelineStartMs, fixture.clip.timelineStartMs);
  assert.equal(clip.timelineDurationMs, fixture.clip.timelineDurationMs);

  const rewritten = JSON.parse(fs.readFileSync(fixture.manifestPath, 'utf8'));
  assert.equal(rewritten.editor.composition.assets[0].sessionPath, 'screen/primary');
  assert.equal(rewritten.editor.composition.clips[0].assetId, fixture.assetId);
});

test('returns an opaque project-media URL for project previews', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-project-preview-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Opaque preview' });
  const directory = store.directoryFor(project.id);
  const sessionId = 'session-preview';
  const screenDirectory = path.join(directory, 'sessions', sessionId, 'screen');
  fs.mkdirSync(screenDirectory, { recursive: true });
  fs.writeFileSync(path.join(screenDirectory, 'capture.mp4'), 'video');

  const manifestPath = path.join(directory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.sessions = [{ sessionId, relativePath: path.join('sessions', sessionId) }];
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const previewSrc = store.list().find((entry) => entry.id === project.id)?.previewSrc;
  assert.match(previewSrc, /^project-media:\/\/asset\//);
  assert.doesNotMatch(previewSrc, /^file:/);
  assert.ok(store.mediaFileForUrl(previewSrc));
});

test('imports dropped project media safely and never returns a local path', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-dropped-media-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Dropped media' });
  const source = path.join(root, 'recording.mp4');
  fs.writeFileSync(source, 'video');

  const imported = store.importDroppedProjectMedia(project.id, {
    kind: 'video',
    source,
  });
  assert.equal(imported.kind, 'video');
  assert.match(imported.src, /^project-media:/);
  assert.doesNotMatch(imported.src, /^file:/);
  assert.ok(fs.existsSync(path.join(store.directoryFor(project.id), 'media', imported.fileName)));
  assert.doesNotMatch(JSON.stringify(imported), /file:|recording\.mp4/);

  const audio = path.join(root, 'voice.wav');
  fs.writeFileSync(audio, 'audio');
  assert.throws(
    () =>
      store.importDroppedProjectMedia(project.id, {
        kind: 'video',
        source: audio,
      }),
    /non autorisé|invalide/i,
  );

  const folder = path.join(root, 'folder.mp4');
  fs.mkdirSync(folder);
  assert.throws(
    () =>
      store.importDroppedProjectMedia(project.id, {
        kind: 'video',
        source: folder,
      }),
    /invalide|fichier|directory/i,
  );
  assert.throws(
    () =>
      store.importDroppedProjectMedia(project.id, {
        kind: 'video',
        source: '',
      }),
    /invalide|chemin/i,
  );
});

test('normalizes the v7 visual track identity and preserves it through editor-state round trips', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-track-id-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Track identity' });
  const source = path.join(root, 'clip.mp4');
  fs.writeFileSync(source, 'video');
  const asset = store.importEditorMedia(project.id, { kind: 'video', source });
  const trackId = 'visual-track-1';
  const state = store.editorState(project.id);
  state.composition = {
    schemaVersion: 14,
    keyboardCaptionSessions: [],
    assets: [{ ...asset, durationMs: 2_000 }],
    clips: [
      visualClip(asset.id, {
        id: 'left',
        trackId,
        timelineDurationMs: 1_000,
        sourceDurationMs: 1_000,
      }),
      visualClip(asset.id, {
        id: 'right',
        trackId,
        timelineStartMs: 1_000,
        timelineDurationMs: 1_000,
        sourceInMs: 1_000,
        sourceDurationMs: 1_000,
        order: 1,
      }),
    ],
  };

  const saved = store.saveEditorState(project.id, state);
  assert.equal(saved.composition.schemaVersion, 14);
  assert.deepEqual(
    saved.composition.clips.map((clip) => clip.trackId),
    [trackId, trackId],
  );
  assert.deepEqual(
    store.editorState(project.id).composition.clips.map((clip) => clip.trackId),
    [trackId, trackId],
  );
});

test('migrates only certain contiguous v3 visual fragments into one track', () => {
  const asset = {
    id: 'asset-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 3_000,
    width: 1920,
    height: 1080,
    origin: 'project',
  };
  const migrated = migrateComposition(
    {
      schemaVersion: 3,
      assets: [asset],
      clips: [
        visualClip(asset.id, {
          id: 'certain-left',
          timelineDurationMs: 1_000,
          sourceDurationMs: 1_000,
        }),
        visualClip(asset.id, {
          id: 'certain-right',
          timelineStartMs: 1_000,
          timelineDurationMs: 1_000,
          sourceInMs: 1_000,
          sourceDurationMs: 1_000,
        }),
        visualClip(asset.id, {
          id: 'ambiguous',
          timelineStartMs: 1_500,
          timelineDurationMs: 1_000,
          sourceInMs: 1_500,
          sourceDurationMs: 1_000,
        }),
      ],
    },
    true,
    [],
  );

  assert.equal(migrated.schemaVersion, 14);
  const certain = migrated.clips.filter((clip) => clip.id.startsWith('certain-'));
  assert.equal(certain.length, 2);
  assert.ok(certain[0].trackId);
  assert.equal(certain[0].trackId, certain[1].trackId);
  assert.notEqual(migrated.clips.find((clip) => clip.id === 'ambiguous').trackId, certain[0].trackId);
});

test('rejects invalid visual track identities and overlapping clips assigned to one track', () => {
  const asset = {
    id: 'asset-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 2_000,
    width: 1920,
    height: 1080,
    origin: 'project',
  };
  const base = {
    schemaVersion: 14,
    assets: [asset],
    keyboardCaptionSessions: [],
  };
  assert.throws(
    () =>
      normalizeComposition({
        ...base,
        clips: [visualClip(asset.id, { trackId: '' })],
      }),
    /track|piste|identit/i,
  );
  assert.throws(
    () =>
      normalizeComposition({
        ...base,
        clips: [
          visualClip(asset.id, { id: 'first', trackId: 'same-track' }),
          visualClip(asset.id, {
            id: 'second',
            trackId: 'same-track',
            timelineStartMs: 500,
          }),
        ],
      }),
    /overlap|chevauch|track|piste/i,
  );
});

test('migration groups a mixed-order chain of certain v3 split fragments and keeps another track separate', () => {
  const asset = {
    id: 'asset-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 4_000,
    width: 1920,
    height: 1080,
    origin: 'project',
  };
  const legacyVisual = (id, overrides) => {
    const clip = visualClip(asset.id, { id, ...overrides });
    delete clip.trackId;
    return clip;
  };
  const migrated = migrateComposition(
    {
      schemaVersion: 3,
      assets: [asset],
      clips: [
        legacyVisual('chain-middle', {
          timelineStartMs: 1_000,
          timelineDurationMs: 1_000,
          sourceInMs: 1_000,
          sourceDurationMs: 1_000,
          order: 4,
        }),
        legacyVisual('other-track', {
          timelineStartMs: 500,
          timelineDurationMs: 500,
          sourceInMs: 0,
          sourceDurationMs: 500,
          order: 1,
          transform: { x: 0.2, y: 0.2, width: 0.5, height: 0.5 },
        }),
        legacyVisual('chain-right', {
          timelineStartMs: 2_000,
          timelineDurationMs: 1_000,
          sourceInMs: 2_000,
          sourceDurationMs: 1_000,
          order: 2,
        }),
        legacyVisual('chain-left', {
          timelineStartMs: 0,
          timelineDurationMs: 1_000,
          sourceInMs: 0,
          sourceDurationMs: 1_000,
          order: 3,
        }),
      ],
    },
    true,
    [],
  );

  const chain = migrated.clips.filter((clip) => clip.id.startsWith('chain-'));
  assert.equal(chain.length, 3);
  assert.equal(new Set(chain.map((clip) => clip.trackId)).size, 1);
  assert.notEqual(migrated.clips.find((clip) => clip.id === 'other-track').trackId, chain[0].trackId);
});

test('migrates Golden Canvas 2 v4 screen fragments to v14 without losing visual properties', () => {
  const asset = {
    id: 'session:golden-canvas:screen:segment-0001.mp4',
    kind: 'video',
    name: 'Screen recording',
    fileName: null,
    durationMs: 7_513,
    width: 1920,
    height: 1080,
    origin: 'session',
    sessionId: 'golden-canvas',
    sessionPath: 'screen/segment-0001.mp4',
  };
  const first = visualClip(asset.id, {
    id: 'screen',
    trackId: 'screen',
    timelineStartMs: 0,
    timelineDurationMs: 580,
    sourceInMs: 0,
    sourceDurationMs: 580,
    transform: {
      x: 0.16828039203811374,
      y: 0.16828039203811374,
      width: 0.8317196079618863,
      height: 0.8317196079618863,
    },
    appearance: { ...visualClip(asset.id).appearance, shadowSize: 'md' },
  });
  const second = visualClip(asset.id, {
    id: '64527578-9583-414d-ba72-9de1643c45eb',
    trackId: '64527578-9583-414d-ba72-9de1643c45eb',
    timelineStartMs: 580,
    timelineDurationMs: 6_933,
    sourceInMs: 580,
    sourceDurationMs: 6_933,
    transform: { x: 0, y: 0, width: 1, height: 1 },
    appearance: { ...visualClip(asset.id).appearance, shadowSize: 'custom' },
  });
  const third = visualClip(asset.id, {
    id: 'non-continuous',
    trackId: 'non-continuous',
    timelineStartMs: 8_000,
    timelineDurationMs: 500,
    sourceInMs: 8_000,
    sourceDurationMs: 500,
  });
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-golden-canvas-migration-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Golden Canvas 2' });
  const directory = store.directoryFor(project.id);
  const manifestPath = path.join(directory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.editor.composition = {
    schemaVersion: 4,
    assets: [asset],
    clips: [first, second, third],
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const migrated = store.editorState(project.id);

  assert.equal(migrated.schemaVersion, 3);
  assert.equal(migrated.composition.schemaVersion, 14);
  const migratedFirst = migrated.composition.clips.find((clip) => clip.id === first.id);
  const migratedSecond = migrated.composition.clips.find((clip) => clip.id === second.id);
  const migratedThird = migrated.composition.clips.find((clip) => clip.id === third.id);
  assert.equal(migratedFirst.trackId, migratedSecond.trackId);
  assert.notEqual(migratedThird.trackId, migratedFirst.trackId);
  assert.deepEqual(migratedFirst.transform, first.transform);
  assert.deepEqual(migratedSecond.transform, second.transform);
  assert.equal(migratedFirst.appearance.shadowSize, 'md');
  assert.equal(migratedSecond.appearance.shadowSize, 'custom');

  const persisted = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(persisted.editor.composition.schemaVersion, 14);
  assert.deepEqual(
    persisted.editor.composition.clips.map((clip) => clip.trackId),
    migrated.composition.clips.map((clip) => clip.trackId),
  );
  assert.deepEqual(store.editorState(project.id), migrated);
});

test('project store reports media feature badges only when actual files exist', () => {
  const { directory: root } = setup();
  const store = createProjectStore(root);
  const project = store.create({ name: 'Feature Detection' });
  const directory = store.directoryFor(project.id);
  const mediaDir = path.join(directory, 'media');
  fs.mkdirSync(mediaDir, { recursive: true });
  fs.writeFileSync(path.join(mediaDir, 'screen.mp4'), 'dummy-screen-data');
  fs.writeFileSync(path.join(mediaDir, 'webcam.mp4'), 'dummy-webcam-data');
  fs.writeFileSync(path.join(mediaDir, 'system-audio.webm'), 'dummy-system-audio-data');
  fs.writeFileSync(path.join(mediaDir, 'microphone.webm'), 'dummy-microphone-data');

  const manifestPath = path.join(directory, 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  manifest.editor.composition = {
    schemaVersion: 14,
    assets: [
      {
        id: 'screen-asset',
        kind: 'video',
        name: 'Screen',
        fileName: 'screen.mp4',
        origin: 'project',
      },
      {
        id: 'webcam-asset',
        kind: 'video',
        name: 'Webcam',
        fileName: 'webcam.mp4',
        origin: 'project',
      },
      {
        id: 'system-audio-asset',
        kind: 'audio',
        name: 'System audio',
        fileName: 'system-audio.webm',
        origin: 'project',
      },
      {
        id: 'microphone-asset',
        kind: 'audio',
        name: 'Microphone',
        fileName: 'microphone.webm',
        origin: 'project',
      },
      {
        id: 'missing-asset',
        kind: 'video',
        name: 'Missing',
        fileName: 'missing.mp4',
        origin: 'project',
      },
    ],
    keyboardCaptionSessions: [],
    clips: [
      {
        id: 'screen-clip',
        trackId: 'track-1',
        kind: 'screen',
        timeRange: { startMs: 0, endMs: 1000 },
        sourceTimeRange: { startMs: 0, endMs: 1000 },
        assetId: 'screen-asset',
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        order: 1,
        volume: 1,
        isMuted: false,
        transitions: { entry: null, exit: null },
      },
      {
        id: 'webcam-clip',
        trackId: 'track-2',
        kind: 'webcam',
        timeRange: { startMs: 0, endMs: 1000 },
        sourceTimeRange: { startMs: 0, endMs: 1000 },
        assetId: 'webcam-asset',
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        order: 2,
        volume: 1,
        isMuted: false,
        cameraLayoutPreset: 'custom',
        cameraFramingPreset: 'custom',
        transitions: { entry: null, exit: null },
      },
      {
        id: 'caption-clip',
        trackId: 'track-3',
        kind: 'caption',
        timeRange: { startMs: 0, endMs: 1000 },
        caption: {
          type: 'text',
          sentences: [
            {
              id: 's1',
              text: 'Hello',
              startMs: 0,
              endMs: 1000,
              words: [{ text: 'Hello', startMs: 0, endMs: 1000 }],
            },
          ],
          style: {
            fontFamily: 'sans-serif',
            fontWeight: 800,
            fontStyle: 'normal',
            textDecoration: 'none',
            textAlign: 'center',
            lineHeight: 1.2,
            letterSpacing: 0,
            color: '#ffffff',
            fontSize: 24,
            wrap: true,
            shadowColor: '#000000',
            shadowBlur: 4,
            backdropBlur: 0,
            outlineColor: '#000000',
            outlineWidth: 0,
            extrusionDepth: 0,
            placement: 'bottom',
          },
        },
        order: 3,
        transitions: { entry: null, exit: null },
      },
      {
        id: 'system-audio-clip',
        trackId: 'track-4',
        kind: 'audio',
        timeRange: { startMs: 0, endMs: 1000 },
        sourceTimeRange: { startMs: 0, endMs: 1000 },
        assetId: 'system-audio-asset',
        role: 'system',
        order: 4,
        volume: 1,
      },
      {
        id: 'microphone-clip',
        trackId: 'track-5',
        kind: 'audio',
        timeRange: { startMs: 0, endMs: 1000 },
        sourceTimeRange: { startMs: 0, endMs: 1000 },
        assetId: 'microphone-asset',
        role: 'microphone',
        order: 5,
        volume: 1,
      },
    ],
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const list = store.list();
  const summary = list.find((p) => p.id === project.id);
  assert(summary);
  assert.equal(summary.hasScreen, true);
  assert.equal(summary.hasCamera, true);
  assert.equal(summary.hasCaption, true);
  assert.equal(summary.hasSystemAudio, true);
  assert.equal(summary.hasMicrophone, true);

  // When webcam asset file is removed, hasCamera becomes false
  fs.rmSync(path.join(mediaDir, 'webcam.mp4'));
  const listAfterRemoval = store.list();
  const summaryAfterRemoval = listAfterRemoval.find((p) => p.id === project.id);
  assert.equal(summaryAfterRemoval.hasCamera, false);
  assert.equal(summaryAfterRemoval.hasScreen, true);
  assert.equal(summaryAfterRemoval.hasCaption, true);

  fs.rmSync(path.join(mediaDir, 'microphone.webm'));
  const listAfterMicrophoneRemoval = store.list();
  const summaryAfterMicrophoneRemoval = listAfterMicrophoneRemoval.find((p) => p.id === project.id);
  assert.equal(summaryAfterMicrophoneRemoval.hasSystemAudio, true);
  assert.equal(summaryAfterMicrophoneRemoval.hasMicrophone, false);
});

test('project store detects recorded audio features from session manifests without synced composition clips', () => {
  const { directory: root } = setup();
  const store = createProjectStore(root);
  const project = store.create({ name: 'Session audio feature detection' });
  const directory = store.directoryFor(project.id);
  const sessionId = 'session-audio-features';
  const sessionDirectory = path.join(directory, 'sessions', sessionId);
  const systemAudioPath = path.join(sessionDirectory, 'system-audio', 'segment-0001.webm');
  const microphonePath = path.join(sessionDirectory, 'microphone', 'segment-0001.webm');
  fs.mkdirSync(path.dirname(systemAudioPath), { recursive: true });
  fs.mkdirSync(path.dirname(microphonePath), { recursive: true });
  fs.writeFileSync(systemAudioPath, 'system-audio-segment');
  fs.writeFileSync(microphonePath, 'microphone-segment');

  const sessionManifestPath = path.join(sessionDirectory, 'manifest.json');
  const sessionManifest = {
    sessionId,
    tracks: [
      {
        kind: 'system-audio',
        status: 'completed',
        segments: [{ path: 'system-audio/segment-0001.webm', complete: true }],
      },
      {
        kind: 'microphone',
        status: 'completed',
        segments: [{ path: 'microphone/segment-0001.webm', complete: true }],
      },
    ],
  };
  fs.writeFileSync(sessionManifestPath, `${JSON.stringify(sessionManifest, null, 2)}\n`);

  const projectManifestPath = path.join(directory, 'project.json');
  const projectManifest = JSON.parse(fs.readFileSync(projectManifestPath, 'utf8'));
  projectManifest.sessions = [{ sessionId, relativePath: path.join('sessions', sessionId) }];
  fs.writeFileSync(projectManifestPath, `${JSON.stringify(projectManifest, null, 2)}\n`);

  const withRecordedAudio = store.list().find((entry) => entry.id === project.id);
  assert(withRecordedAudio);
  assert.equal(withRecordedAudio.hasSystemAudio, true);
  assert.equal(withRecordedAudio.hasMicrophone, true);

  fs.rmSync(systemAudioPath);
  const afterMissingSegment = store.list().find((entry) => entry.id === project.id);
  assert(afterMissingSegment);
  assert.equal(afterMissingSegment.hasSystemAudio, false);
  assert.equal(afterMissingSegment.hasMicrophone, true);

  sessionManifest.tracks.find((track) => track.kind === 'microphone').status = 'failed';
  fs.writeFileSync(sessionManifestPath, `${JSON.stringify(sessionManifest, null, 2)}\n`);
  const afterFailedTrack = store.list().find((entry) => entry.id === project.id);
  assert(afterFailedTrack);
  assert.equal(afterFailedTrack.hasSystemAudio, false);
  assert.equal(afterFailedTrack.hasMicrophone, false);
});

test('marks a newly created project editor state as fresh', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-fresh-project-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Fresh project' });

  assert.equal(store.editorState(project.id).isFresh, true);
});

test('preserves the fresh marker while migrating a legacy cursor selection', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-fresh-cursor-migration-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Fresh cursor migration' });
  const manifestPath = path.join(store.directoryFor(project.id), 'project.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  delete manifest.editor.presentation.cursor.selection;
  manifest.editor.presentation.cursor.selectedCursor = 'automatic';
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const state = store.editorState(project.id);

  assert.equal(state.isFresh, true);
  assert.deepEqual(state.presentation.cursor.selection, {
    packId: 'builtin:macos',
    mode: 'automatic',
    cursorId: null,
  });
});

test('clears the fresh marker after the first editor-state save', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-fresh-save-'));
  const store = createProjectStore(root);
  const project = store.create({ name: 'Fresh save' });
  const state = store.editorState(project.id);

  assert.equal(state.isFresh, true);
  const saved = store.saveEditorState(project.id, state);

  assert.equal(saved.isFresh, false);
  assert.equal(store.editorState(project.id).isFresh, false);
});

test('does not mark existing or migrated projects without the marker as fresh', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-editor-existing-project-'));
  const store = createProjectStore(root);
  const existing = store.create({ name: 'Existing project' });
  const existingDirectory = store.directoryFor(existing.id);
  const existingManifestPath = path.join(existingDirectory, 'project.json');
  const existingManifest = JSON.parse(fs.readFileSync(existingManifestPath, 'utf8'));
  delete existingManifest.editor.applyGlobalDefaults;
  fs.writeFileSync(existingManifestPath, `${JSON.stringify(existingManifest, null, 2)}\n`);

  assert.equal(store.editorState(existing.id).isFresh, false);

  const migrated = store.create({ name: 'Migrated project' });
  const migratedDirectory = store.directoryFor(migrated.id);
  const migratedManifestPath = path.join(migratedDirectory, 'project.json');
  const migratedManifest = JSON.parse(fs.readFileSync(migratedManifestPath, 'utf8'));
  migratedManifest.editor = {
    schemaVersion: 2,
    composition: { schemaVersion: 1, assets: [], clips: [] },
    zoom: { elements: [], generatedSessions: [] },
    presentation: migratedManifest.editor.presentation,
  };
  fs.writeFileSync(migratedManifestPath, `${JSON.stringify(migratedManifest, null, 2)}\n`);

  assert.equal(store.editorState(migrated.id).isFresh, false);
});

test('media rotation survives native normalization and materialization without losing decimals', () => {
  const asset = {
    id: 'asset-video',
    kind: 'video',
    name: 'Video',
    fileName: 'video.mp4',
    durationMs: 2000,
    width: 1920,
    height: 1080,
    origin: 'project',
  };
  for (const rotation of [undefined, 0, 90, 32.75, -90]) {
    const document = {
      ...emptyComposition(),
      assets: [asset],
      clips: [visualClip(asset.id, { ...(rotation === undefined ? {} : { rotation }) })],
    };
    const result = normalizeComposition(document);
    assert.equal(result.clips[0].rotation, rotation);
    assert.equal(normalizeComposition(JSON.parse(JSON.stringify(result))).clips[0].rotation, rotation);
  }
  for (const rotation of ['90', null, NaN, Infinity]) {
    assert.throws(
      () =>
        normalizeComposition({ ...emptyComposition(), assets: [asset], clips: [visualClip(asset.id, { rotation })] }),
      /Rotation/,
    );
  }
});

test('text rotation survives native normalization while malformed angles are rejected', () => {
  for (const rotation of [undefined, 0, 32.75, 270]) {
    const clip = captionClip(
      textCaption({ style: canonicalCaptionStyle() }),
      rotation === undefined ? {} : { rotation },
    );
    const result = normalizeComposition({ ...emptyComposition(), clips: [clip] });
    assert.equal(result.clips[0].rotation, rotation);
    assert.equal(normalizeComposition(JSON.parse(JSON.stringify(result))).clips[0].rotation, rotation);
  }
  for (const rotation of [null, '90', Infinity, NaN])
    assert.throws(
      () => normalizeComposition({ ...emptyComposition(), clips: [captionClip(textCaption(), { rotation })] }),
      /Rotation/,
    );
});

const cursorStyle = () => ({
  selection: { packId: 'builtin:macos', mode: 'automatic', cursorId: null },
  size: 45,
  color: '#000000',
  shadow: { enabled: true, blur: 6, color: '#000000', direction: 'bottom' },
  clickEffects: createDefaultCursorClickEffects(),
  motion: {
    preset: 'smooth',
    smoothing: 0.67,
    springMassMultiplier: 1.29,
    motionBlur: 0.4,
    stopSpringEnabled: true,
    stopSpringStrength: 0.45,
  },
  autoHide: { enabled: false, delaySeconds: 2, fadeDurationMs: 250 },
});
const cursorComposition = () => ({
  ...emptyComposition(),
  assets: [
    {
      id: 'recording',
      kind: 'video',
      name: 'Recording',
      fileName: 'screen.mp4',
      durationMs: 2000,
      width: 100,
      height: 50,
      origin: 'project',
    },
  ],
  clips: [
    visualClip('recording', { id: 'first', kind: 'screen', trackId: 'recording', cursorSettings: cursorStyle() }),
    visualClip('recording', {
      id: 'second',
      kind: 'screen',
      trackId: 'recording',
      timelineStartMs: 1000,
      sourceInMs: 1000,
      cursorSettings: { ...cursorStyle(), size: 90, color: '#ff0000' },
    }),
  ],
});
test('independent cursor settings survive project serialization and reopening', () => {
  const before = cursorComposition(),
    saved = normalizeComposition(before),
    reopened = normalizeComposition(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(
    reopened.clips.map((clip) => [clip.cursorSettings.size, clip.cursorSettings.color]),
    [
      [45, '#000000'],
      [90, '#ff0000'],
    ],
  );
  before.clips[0].cursorSettings.shadow.blur = 30;
  assert.equal(saved.clips[0].cursorSettings.shadow.blur, 6);
});
test('cursor settings are rejected on other clip kinds or with malformed nested values', () => {
  const badKind = cursorComposition();
  badKind.clips[0].kind = 'video';
  assert.throws(() => normalizeComposition(badKind), /screen recordings/);
  const badValue = cursorComposition();
  badValue.clips[0].cursorSettings.motion.smoothing = NaN;
  assert.throws(() => normalizeComposition(badValue), /cursor/);
  const badEffects = cursorComposition();
  badEffects.clips[0].cursorSettings.clickEffects.left = {};
  assert.throws(() => normalizeComposition(badEffects), /cursor/i);
});
test('older clips inherit project cursor settings and packaged applications include the shared validator', () => {
  const value = cursorComposition();
  delete value.clips[0].cursorSettings;
  assert.equal(normalizeComposition(value).clips[0].cursorSettings, undefined);
  assert.ok(require('../package.json').build.files.includes('packages/engine/src/capture/screen-cursor-schema.js'));
});
