const { BrowserWindow, screen } = require('electron');
const path = require('path');
const { developmentRendererUrl } = require('../lifecycle/development-session.cjs');
const { enforceDefaultZoom, installBrowserZoomPolicy } = require('../window/browser-zoom-policy.cjs');

// The GNOME extension that keeps this window out of recordings finds it by this title.
const WINDOW_TITLE = 'Beam Camera';
const DEFAULT_SIZE = { width: 220, height: 220 };
const PREVIOUS_DEFAULT_SIZE = { width: 320, height: 180 };
const MIN_SIZE = { width: 120, height: 90 };

function createCameraOverlayWindow({
  applicationRoot,
  isPackaged,
  preferencesStore = null,
  platform = process.platform,
  canAcceptWork = () => true,
  onWebContentsDestroyed = () => {},
}) {
  let window = null;
  let currentState = null;
  let hoverTimer = null;
  let savePlacementTimer = null;
  let isHovered = false;
  let active = true;
  let rendererReady = false;
  let readyWaiters = [];

  const settleReadyWaiters = (ready) => {
    const waiters = readyWaiters;
    readyWaiters = [];
    for (const waiter of waiters) {
      waiter.signal?.removeEventListener('abort', waiter.onAbort);
      waiter.resolve(ready);
    }
  };

  const waitForRenderer = (signal) =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(Object.assign(new Error('The camera recording command was cancelled.'), { name: 'AbortError' }));
        return;
      }
      const waiter = {
        resolve,
        reject,
        signal,
        onAbort: () => {
          readyWaiters = readyWaiters.filter((entry) => entry !== waiter);
          reject(Object.assign(new Error('The camera recording command was cancelled.'), { name: 'AbortError' }));
        },
      };
      signal?.addEventListener('abort', waiter.onAbort, { once: true });
      readyWaiters.push(waiter);
    });

  const readSavedPlacement = () => {
    const saved = preferencesStore?.read()?.extras?.cameraOverlay;
    if (!saved || typeof saved !== 'object') return null;
    const x = Number(saved.x);
    const y = Number(saved.y);
    const width = Number(saved.width);
    const height = Number(saved.height);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) return null;
    const previousDefault = width === PREVIOUS_DEFAULT_SIZE.width && height === PREVIOUS_DEFAULT_SIZE.height;
    return {
      x: Math.round(x + (previousDefault ? width - DEFAULT_SIZE.width : 0)),
      y: Math.round(y + (previousDefault ? height - DEFAULT_SIZE.height : 0)),
      width: previousDefault ? DEFAULT_SIZE.width : Math.max(MIN_SIZE.width, Math.round(width)),
      height: previousDefault ? DEFAULT_SIZE.height : Math.max(MIN_SIZE.height, Math.round(height)),
    };
  };

  const persistPlacement = () => {
    if (!preferencesStore || !window || window.isDestroyed() || !window.isVisible()) return;
    const bounds = window.getBounds();
    preferencesStore.patch({
      extras: {
        cameraOverlay: {
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
        },
      },
    });
  };

  const schedulePlacementSave = () => {
    if (!preferencesStore) return;
    if (savePlacementTimer) clearTimeout(savePlacementTimer);
    savePlacementTimer = setTimeout(() => {
      savePlacementTimer = null;
      persistPlacement();
    }, 150);
  };

  const flushPlacementSave = () => {
    if (savePlacementTimer) clearTimeout(savePlacementTimer);
    savePlacementTimer = null;
    persistPlacement();
  };

  const load = (target, query) => {
    if (isPackaged) target.loadFile(path.join(applicationRoot, 'dist/html/index.html'), { query });
    else target.loadURL(developmentRendererUrl(`index.html?${new URLSearchParams(query).toString()}`));
  };

  let lastKnownBounds = null;

  const syncHoverState = () => {
    if (!window || window.isDestroyed()) return;
    const bounds = window.getBounds();
    if (
      !lastKnownBounds ||
      bounds.x !== lastKnownBounds.x ||
      bounds.y !== lastKnownBounds.y ||
      bounds.width !== lastKnownBounds.width ||
      bounds.height !== lastKnownBounds.height
    ) {
      lastKnownBounds = { ...bounds };
      schedulePlacementSave();
    }
    const point = screen.getCursorScreenPoint();
    const next =
      point.x >= bounds.x &&
      point.x < bounds.x + bounds.width &&
      point.y >= bounds.y &&
      point.y < bounds.y + bounds.height;
    if (next === isHovered) return;
    isHovered = next;
    window.webContents.send('camera-overlay:hover', next);
  };

  const startHoverTracking = () => {
    if (hoverTimer) return;
    hoverTimer = setInterval(syncHoverState, 80);
  };

  const stopHoverTracking = () => {
    if (!hoverTimer) return;
    clearInterval(hoverTimer);
    hoverTimer = null;
    isHovered = false;
  };

  const create = () => {
    if (!canAcceptWork()) return null;
    if (window && !window.isDestroyed()) return window;
    const saved = readSavedPlacement();
    const primaryWorkArea = screen.getPrimaryDisplay().workArea;
    const width = saved?.width || DEFAULT_SIZE.width;
    const height = saved?.height || DEFAULT_SIZE.height;
    let x = saved?.x ?? primaryWorkArea.x + primaryWorkArea.width - width - 20;
    let y = saved?.y ?? primaryWorkArea.y + primaryWorkArea.height - height - 20;

    const display = screen.getDisplayMatching({ x, y, width, height });
    if (display) {
      const maxX = display.workArea.x + Math.max(0, display.workArea.width - width);
      const maxY = display.workArea.y + Math.max(0, display.workArea.height - height);
      x = Math.min(Math.max(x, display.workArea.x), maxX);
      y = Math.min(Math.max(y, display.workArea.y), maxY);
    }

    window = new BrowserWindow({
      title: WINDOW_TITLE,
      width,
      height,
      minWidth: MIN_SIZE.width,
      minHeight: MIN_SIZE.height,
      x,
      y,
      frame: false,
      // Electron does not reliably support manually resizing transparent
      // windows on Linux. The camera fills its window, so an opaque black
      // backing preserves its appearance while restoring native resize edges.
      transparent: platform !== 'linux',
      backgroundColor: platform === 'linux' ? '#000000' : '#00000000',
      thickFrame: platform === 'linux',
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: true,
      // Wayland's compositor-provided resize boundary for frameless windows is
      // part of the GTK shadow/decorations. Keep it enabled on Linux.
      hasShadow: platform === 'linux',
      webPreferences: {
        backgroundThrottling: false,
        zoomFactor: 1,
        preload: path.join(applicationRoot, 'apps/desktop/electron/preload.cjs'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: false,
      },
    });
    const cleanupBrowserZoomPolicy = installBrowserZoomPolicy(window.webContents);
    rendererReady = false;
    window.setContentProtection(true);
    window.on('page-title-updated', (event) => event.preventDefault());
    window.setAlwaysOnTop(true, 'floating');
    window.on('move', schedulePlacementSave);
    window.on('moved', () => {
      flushPlacementSave();
    });
    window.on('resize', schedulePlacementSave);
    window.on('resized', () => {
      flushPlacementSave();
    });
    window.on('closed', () => {
      flushPlacementSave();
      rendererReady = false;
      settleReadyWaiters(false);
      window = null;
      stopHoverTracking();
    });
    const contents = window.webContents;
    contents.once('destroyed', () => {
      cleanupBrowserZoomPolicy();
      onWebContentsDestroyed(contents);
    });
    window.webContents.once('did-finish-load', () => {
      if (currentState) window?.webContents.send('camera-overlay:state', currentState);
    });
    load(window, { cameraOverlay: '1' });
    return window;
  };

  const configure = (state) => {
    if (!canAcceptWork()) return false;
    currentState = { cameraId: state?.cameraId || 'off' };
    if (!active || currentState.cameraId === 'off') {
      if (window && !window.isDestroyed()) {
        window.webContents.send('camera-overlay:state', {
          ...currentState,
          cameraId: 'off',
        });
        flushPlacementSave();
        window.hide();
      }
      return true;
    }
    const overlay = create();
    if (!overlay) return false;
    enforceDefaultZoom(overlay.webContents);
    overlay.webContents.send('camera-overlay:state', currentState);
    overlay.showInactive();
    overlay.moveTop();
    startHoverTracking();
    return true;
  };

  const setActive = (next) => {
    active = Boolean(next);
    configure(currentState || { cameraId: 'off' });
  };

  const resetPlacement = () => {
    if (!window || window.isDestroyed()) return false;
    const bounds = window.getBounds();
    const area = screen.getDisplayMatching(bounds).workArea;
    window.setPosition(
      Math.round(area.x + area.width - bounds.width - 20),
      Math.round(area.y + area.height - bounds.height - 20),
    );
    persistPlacement();
    return true;
  };

  const state = () => {
    if (!currentState) return null;
    if (!window || window.isDestroyed()) return currentState;
    const bounds = window.getBounds();
    const display = screen.getDisplayMatching(bounds).workArea;
    return {
      ...currentState,
      placement: {
        x: (bounds.x - display.x) / display.width,
        y: (bounds.y - display.y) / display.height,
        width: bounds.width / display.width,
        height: bounds.height / display.height,
      },
    };
  };

  const markRendererReady = (sender) => {
    if (!window || window.isDestroyed() || sender !== window.webContents) return false;
    rendererReady = true;
    settleReadyWaiters(true);
    if (currentState) window.webContents.send('camera-overlay:state', currentState);
    return true;
  };

  const sendRecordingCommand = async (command, { signal } = {}) => {
    const target = create();
    if (!target) throw new Error('The camera overlay is unavailable.');
    const ready = rendererReady || (await waitForRenderer(signal));
    if (signal?.aborted)
      throw Object.assign(new Error('The camera recording command was cancelled.'), { name: 'AbortError' });
    if (!ready || target !== window || target.isDestroyed()) throw new Error('The camera overlay was closed.');
    target.webContents.send('camera-overlay:recording-command', command);
  };

  const isRenderer = (sender) => Boolean(window && !window.isDestroyed() && sender === window.webContents);

  return {
    configure,
    setActive,
    resetPlacement,
    state,
    markRendererReady,
    sendRecordingCommand,
    isRenderer,
    destroy: () => {
      flushPlacementSave();
      stopHoverTracking();
      if (window && !window.isDestroyed()) window.destroy();
    },
  };
}

module.exports = { createCameraOverlayWindow };
