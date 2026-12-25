const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const test = require('node:test');
const { EventEmitter } = require('node:events');

function createElectronFixture(savedExtras = {}) {
  const calls = [];
  const windows = [];
  const display = {
    workArea: { x: 0, y: 0, width: 1920, height: 1080 },
  };

  class FakeWindow {
    constructor(options) {
      this.options = options;
      this.listeners = new Map();
      this.bounds = {
        x: options.x,
        y: options.y,
        width: options.width,
        height: options.height,
      };
      this.visible = false;
      this.destroyed = false;
      this.webContents = Object.assign(new EventEmitter(), {
        getURL: () => 'http://localhost:6500/html/index.html?cameraOverlay=1',
        isDestroyed: () => this.destroyed,
        zoomFactor: 4,
        setZoomLevel: (level) => calls.push(['zoomLevel', level]),
        setZoomFactor: (factor) => {
          this.webContents.zoomFactor = factor;
          calls.push(['zoomFactor', factor]);
        },
        send: (...args) => calls.push(['send', ...args]),
      });
      windows.push(this);
      calls.push(['constructor', options]);
    }

    on(event, listener) {
      this.listeners.set(event, listener);
    }

    once(event, listener) {
      this.listeners.set(event, (...args) => {
        this.listeners.delete(event);
        listener(...args);
      });
    }

    emit(event, ...args) {
      this.listeners.get(event)?.(...args);
    }

    isDestroyed() {
      return this.destroyed;
    }

    isVisible() {
      return this.visible;
    }

    getBounds() {
      return { ...this.bounds };
    }

    getPosition() {
      return [this.bounds.x, this.bounds.y];
    }

    setBounds(next) {
      this.bounds = { ...this.bounds, ...next };
      calls.push(['bounds', this.getBounds()]);
    }

    setPosition(x, y) {
      this.bounds = { ...this.bounds, x, y };
      calls.push(['position', x, y]);
    }

    setContentProtection(value) {
      calls.push(['contentProtection', value]);
    }

    setAlwaysOnTop(value, level) {
      calls.push(['alwaysOnTop', value, level]);
    }

    showInactive() {
      this.visible = true;
      calls.push(['showInactive', this.webContents.zoomFactor]);
      this.emit('show');
    }

    hide() {
      this.visible = false;
      this.emit('hide');
    }

    moveTop() {
      calls.push(['moveTop']);
    }

    loadURL(url) {
      calls.push(['loadURL', url]);
    }

    loadFile(...args) {
      calls.push(['loadFile', ...args]);
    }

    destroy() {
      this.destroyed = true;
      this.emit('closed');
      this.webContents.emit('destroyed');
    }
  }

  const electron = {
    BrowserWindow: FakeWindow,
    screen: {
      getPrimaryDisplay: () => display,
      getDisplayMatching: () => display,
      getCursorScreenPoint: () => ({ x: 500, y: 400 }),
    },
  };
  const originalLoad = Module._load;
  Module._load = function load(request, parent, isMain) {
    return request === 'electron' ? electron : originalLoad.call(this, request, parent, isMain);
  };

  const preferenceState = { extras: structuredClone(savedExtras) };
  const patches = [];
  const preferencesStore = {
    read: () => structuredClone(preferenceState),
    patch: (patch) => {
      patches.push(structuredClone(patch));
      preferenceState.extras = {
        ...preferenceState.extras,
        ...(patch.extras || {}),
      };
      return structuredClone(preferenceState);
    },
  };

  return {
    calls,
    windows,
    patches,
    preferencesStore,
    restore: () => {
      Module._load = originalLoad;
    },
  };
}

function loadOverlayWindow() {
  const modulePath = require.resolve('../apps/desktop/electron/camera/overlay-window.cjs');
  delete require.cache[modulePath];
  return require(modulePath);
}

for (const platform of ['linux', 'win32', 'darwin']) {
  test(`automatic camera startup resets browser zoom before showing on ${platform}`, () => {
    const fixture = createElectronFixture();
    let overlay;
    try {
      overlay = loadOverlayWindow().createCameraOverlayWindow({ applicationRoot: '/app', isPackaged: false, platform });
      overlay.configure({ cameraId: 'camera:front' });
      assert.equal(fixture.windows[0].options.webPreferences.zoomFactor, 1);
      assert.equal(fixture.windows[0].options.frame, false);
      assert.equal(fixture.windows[0].options.transparent, platform !== 'linux');
      assert.equal(fixture.windows[0].options.backgroundColor, platform === 'linux' ? '#000000' : '#00000000');
      assert.equal(fixture.windows[0].options.thickFrame, platform === 'linux');
      assert.equal(fixture.windows[0].options.backgroundMaterial, undefined);
      assert.deepEqual(
        fixture.calls.filter((call) => call[0] === 'showInactive'),
        [['showInactive', 1]],
      );
    } finally {
      overlay?.destroy();
      fixture.restore();
    }
  });

  test(`camera page loading resets zoom restored by Chromium on ${platform}`, () => {
    const fixture = createElectronFixture();
    let overlay;
    try {
      overlay = loadOverlayWindow().createCameraOverlayWindow({ applicationRoot: '/app', isPackaged: true, platform });
      overlay.configure({ cameraId: 'camera:front' });
      const contents = fixture.windows[0].webContents;
      contents.zoomFactor = 4;
      contents.emit('did-finish-load');
      assert.equal(contents.zoomFactor, 1);
      assert.ok(fixture.calls.some((call) => call[0] === 'zoomLevel' && call[1] === 0));
    } finally {
      overlay?.destroy();
      fixture.restore();
    }
  });

  test(`reopening an existing webcam restores its preview zoom on ${platform}`, () => {
    const fixture = createElectronFixture();
    let overlay;
    try {
      overlay = loadOverlayWindow().createCameraOverlayWindow({ applicationRoot: '/app', isPackaged: false, platform });
      overlay.configure({ cameraId: 'camera:front' });
      overlay.setActive(false);
      fixture.windows[0].webContents.zoomFactor = 4;
      overlay.setActive(true);
      assert.equal(fixture.windows.length, 1);
      assert.equal(fixture.windows[0].webContents.zoomFactor, 1);
      assert.deepEqual(
        fixture.calls.filter((call) => call[0] === 'showInactive'),
        [
          ['showInactive', 1],
          ['showInactive', 1],
        ],
      );
    } finally {
      overlay?.destroy();
      fixture.restore();
    }
  });
}

test('camera preview blocks browser zoom shortcuts and releases the policy on destruction', () => {
  const fixture = createElectronFixture();
  let overlay;
  try {
    overlay = loadOverlayWindow().createCameraOverlayWindow({ applicationRoot: '/app', isPackaged: false });
    overlay.configure({ cameraId: 'camera:front' });
    const contents = fixture.windows[0].webContents;
    contents.emit('did-finish-load');
    for (const input of [
      { type: 'keyDown', control: true, key: '+' },
      { type: 'keyDown', meta: true, key: '-' },
    ]) {
      let prevented = false;
      contents.emit(
        'before-input-event',
        {
          preventDefault: () => {
            prevented = true;
          },
        },
        input,
      );
      assert.equal(prevented, true);
    }
    overlay.destroy();
    for (const event of ['before-input-event', 'zoom-changed', 'did-finish-load'])
      assert.equal(contents.listenerCount(event), 0);
  } finally {
    overlay?.destroy();
    fixture.restore();
  }
});

test('opens a new camera preview as a square near the lower-right display edge', () => {
  const fixture = createElectronFixture();
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    const overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'linux',
      preferencesStore: fixture.preferencesStore,
    });

    overlay.configure({ cameraId: 'camera:front' });
    assert.equal(fixture.windows[0].options.webPreferences.backgroundThrottling, false);
    assert.deepEqual(fixture.windows[0].getBounds(), {
      x: 1680,
      y: 840,
      width: 220,
      height: 220,
    });
    overlay.destroy();
  } finally {
    fixture.restore();
  }
});

test('updates the previous default camera shape while keeping its lower-right anchor', () => {
  const fixture = createElectronFixture({
    cameraOverlay: { x: 1580, y: 880, width: 320, height: 180 },
  });
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    const overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'linux',
      preferencesStore: fixture.preferencesStore,
    });

    overlay.configure({ cameraId: 'camera:front' });
    assert.deepEqual(fixture.windows[0].getBounds(), {
      x: 1680,
      y: 840,
      width: 220,
      height: 220,
    });
    overlay.destroy();
  } finally {
    fixture.restore();
  }
});

test('persists camera overlay position and size after native move and resize events', () => {
  const fixture = createElectronFixture();
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    const overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'win32',
      preferencesStore: fixture.preferencesStore,
    });

    overlay.configure({ cameraId: 'camera:front' });
    const window = fixture.windows[0];
    window.setBounds({ x: 321, y: 222, width: 500, height: 300 });
    window.emit('move');
    window.emit('resize');
    window.emit('moved');

    assert.deepEqual(fixture.preferencesStore.read().extras.cameraOverlay, {
      x: 321,
      y: 222,
      width: 500,
      height: 300,
    });
    assert.equal(fixture.patches.at(-1).extras.cameraOverlay.x, 321);
    assert.equal(fixture.patches.at(-1).extras.cameraOverlay.y, 222);
    overlay.destroy();
  } finally {
    fixture.restore();
  }
});

test('restores a saved camera overlay placement when creating the native window', () => {
  const fixture = createElectronFixture({
    cameraOverlay: { x: 321, y: 222, width: 500, height: 300 },
  });
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    const overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'win32',
      preferencesStore: fixture.preferencesStore,
    });

    overlay.configure({ cameraId: 'camera:front' });

    assert.equal(fixture.windows[0].options.width, 500);
    assert.equal(fixture.windows[0].options.height, 300);
    assert.equal(fixture.windows[0].options.x, 321);
    assert.equal(fixture.windows[0].options.y, 222);
    assert.equal(fixture.windows[0].options.resizable, true);
    assert.equal(fixture.windows[0].options.transparent, true);
    assert.equal(fixture.windows[0].options.hasShadow, false);
    overlay.destroy();
  } finally {
    fixture.restore();
  }
});

test('keeps a valid top-left camera overlay placement instead of discarding zero coordinates', () => {
  const fixture = createElectronFixture({
    cameraOverlay: { x: 0, y: 0, width: 500, height: 300 },
  });
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    const overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'linux',
      preferencesStore: fixture.preferencesStore,
    });

    overlay.configure({ cameraId: 'camera:front' });
    assert.equal(fixture.windows[0].options.x, 0);
    assert.equal(fixture.windows[0].options.y, 0);
    assert.equal(fixture.windows[0].options.transparent, false);
    assert.equal(fixture.windows[0].options.backgroundColor, '#000000');
    assert.equal(fixture.windows[0].options.hasShadow, true);

    fixture.windows[0].setPosition(0, 0);
    fixture.windows[0].emit('move');
    fixture.windows[0].emit('moved');
    assert.deepEqual(fixture.preferencesStore.read().extras.cameraOverlay, {
      x: 0,
      y: 0,
      width: 500,
      height: 300,
    });
    overlay.destroy();
  } finally {
    fixture.restore();
  }
});

test('waits for the overlay renderer before forwarding recording commands', async () => {
  const fixture = createElectronFixture();
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    const overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'win32',
      preferencesStore: fixture.preferencesStore,
    });
    const command = {
      commandId: 'command-1',
      recordingId: 'recording-1',
      control: { action: 'prepare' },
    };

    overlay.configure({ cameraId: 'camera:front' });
    const window = fixture.windows[0];
    let settled = false;
    const pending = overlay.sendRecordingCommand(command).then(() => {
      settled = true;
    });
    await Promise.resolve();
    assert.equal(settled, false);
    assert.equal(overlay.markRendererReady({}), false);
    assert.equal(overlay.markRendererReady(window.webContents), true);
    await pending;
    assert.equal(settled, true);
    assert.deepEqual(
      fixture.calls.filter((call) => call[0] === 'send' && call[1] === 'camera-overlay:recording-command').at(-1),
      ['send', 'camera-overlay:recording-command', command],
    );
    overlay.destroy();
  } finally {
    fixture.restore();
  }
});

test('rejects a command waiting for readiness when the overlay closes', async () => {
  const fixture = createElectronFixture();
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    const overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'win32',
    });
    overlay.configure({ cameraId: 'camera:front' });
    const pending = overlay.sendRecordingCommand({ commandId: 'command-1' });
    fixture.windows[0].destroy();
    await assert.rejects(pending, /camera overlay was closed/);
  } finally {
    fixture.restore();
  }
});

test('does not forward a stale command after an aborted readiness wait and a new renderer becomes ready', async () => {
  const fixture = createElectronFixture();
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    const overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'win32',
    });
    const staleCommand = {
      commandId: 'stale-command',
      recordingId: 'recording-1',
    };

    overlay.configure({ cameraId: 'camera:first' });
    const firstWindow = fixture.windows[0];
    const pending = overlay.sendRecordingCommand(staleCommand);
    firstWindow.destroy();
    await assert.rejects(pending, /camera overlay was closed/);

    overlay.configure({ cameraId: 'camera:second' });
    const secondWindow = fixture.windows[1];
    assert.equal(overlay.markRendererReady(secondWindow.webContents), true);
    await Promise.resolve();

    assert.deepEqual(
      fixture.calls.filter((call) => call[0] === 'send' && call[1] === 'camera-overlay:recording-command'),
      [],
    );
    overlay.destroy();
  } finally {
    fixture.restore();
  }
});

test('does not forward an explicitly aborted command when the same renderer becomes ready later', async () => {
  const fixture = createElectronFixture();
  let overlay;
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'win32',
    });
    const staleCommand = {
      commandId: 'aborted-command',
      recordingId: 'recording-1',
    };
    const abort = new AbortController();

    overlay.configure({ cameraId: 'camera:first' });
    const window = fixture.windows[0];
    const pending = overlay.sendRecordingCommand(staleCommand, {
      signal: abort.signal,
    });
    const outcome = pending.then(
      () => 'resolved',
      () => 'rejected',
    );
    abort.abort();
    const outcomeBeforeReady = await Promise.race([
      outcome,
      new Promise((resolve) => setTimeout(() => resolve('pending'), 25)),
    ]);
    assert.equal(overlay.markRendererReady(window.webContents), true);
    await pending.catch(() => undefined);
    assert.equal(outcomeBeforeReady, 'rejected');
    assert.deepEqual(
      fixture.calls.filter((call) => call[0] === 'send' && call[1] === 'camera-overlay:recording-command'),
      [],
    );
  } finally {
    overlay?.destroy();
    fixture.restore();
  }
});

test('notifies the main process when the overlay web contents are destroyed', () => {
  const fixture = createElectronFixture();
  const destroyed = [];
  try {
    const { createCameraOverlayWindow } = loadOverlayWindow();
    const overlay = createCameraOverlayWindow({
      applicationRoot: '/app',
      isPackaged: false,
      platform: 'win32',
      onWebContentsDestroyed: (contents) => destroyed.push(contents),
    });
    overlay.configure({ cameraId: 'camera:front' });
    const contents = fixture.windows[0].webContents;
    fixture.windows[0].destroy();
    assert.deepEqual(destroyed, [contents]);
  } finally {
    fixture.restore();
  }
});

test('keeps its own window title so the GNOME extension can leave it out of recordings', () => {
  const fixture = createElectronFixture();
  try {
    const overlay = loadOverlayWindow().createCameraOverlayWindow({ applicationRoot: '/app', isPackaged: false });
    overlay.configure({ cameraId: 'camera-1' });
    const [window] = fixture.windows;
    let prevented = false;
    window.emit('page-title-updated', { preventDefault: () => (prevented = true) });
    assert.equal(prevented, true, 'the page title must not replace the window title');
    const extension = fs.readFileSync(
      path.join(__dirname, '../apps/desktop/electron/capture/gnome-extension/extension.js'),
      'utf8',
    );
    assert.match(extension, new RegExp(`WINDOW_TITLES = \\[.*'${window.options.title}'`));
    overlay.destroy();
  } finally {
    fixture.restore();
  }
});
