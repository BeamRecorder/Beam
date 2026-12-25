import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const EFFECT_NAME = 'beam-hide-from-capture';
const WINDOW_TITLES = ['Beam Camera', 'Beam Teleprompter'];

// GNOME paints shared-memory recordings and screenshots into a framebuffer of their own, never into
// one that a monitor shows. An effect also stops GNOME from culling the windows behind this one, so
// the recording shows them instead of a hole.
const HideFromCapture = GObject.registerClass(
  class BeamHideFromCapture extends Clutter.Effect {
    vfunc_paint(node, paintContext, flags) {
      const target = paintContext.get_framebuffer();
      const isOnMonitor = global.stage.peek_stage_views().some((view) => view.get_framebuffer() === target);
      if (isOnMonitor) super.vfunc_paint(node, paintContext, flags);
    }
  },
);

export default class BeamWindowPrivacy extends Extension {
  enable() {
    for (const actor of global.get_window_actors()) this._watch(actor.meta_window);
    global.display.connectObject('window-created', (_display, window) => this._watch(window), this);
  }

  disable() {
    global.display.disconnectObject(this);
    for (const actor of global.get_window_actors()) {
      actor.meta_window.disconnectObject(this);
      actor.remove_effect_by_name(EFFECT_NAME);
    }
  }

  _watch(window) {
    window.connectObject('notify::title', () => this._update(window), this);
    this._update(window);
  }

  _update(window) {
    const actor = window.get_compositor_private();
    if (!actor) return;
    const isHidden = Boolean(actor.get_effect(EFFECT_NAME));
    const shouldHide = WINDOW_TITLES.includes(window.title);
    if (shouldHide && !isHidden) actor.add_effect_with_name(EFFECT_NAME, new HideFromCapture());
    if (!shouldHide && isHidden) actor.remove_effect_by_name(EFFECT_NAME);
  }
}
