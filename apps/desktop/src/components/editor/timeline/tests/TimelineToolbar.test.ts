import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import TimelineToolbar from '../TimelineToolbar.vue';
import EditorHistoryControls from '../../EditorHistoryControls.vue';

const PopoverMenuButton = {
  emits: ['select'],
  template: '<button class="add-menu-stub" @click="$emit(\'select\', \'caption\')">Add</button>',
};
const Popover = {
  setup() {
    return { close: () => undefined };
  },
  template: '<div class="popover-stub"><slot name="trigger" :isOpen="false" /><slot :close="close" /></div>',
};
const OpenPopover = {
  setup() {
    return { close: () => undefined };
  },
  template: '<div class="popover-stub"><slot name="trigger" :isOpen="true" /><slot :close="close" /></div>',
};
const BigSlider = {
  props: ['modelValue', 'min', 'max', 'step', 'label'],
  emits: ['update:modelValue'],
  template:
    '<button class="big-slider-stub" @click="$emit(\'update:modelValue\', 275)">{{ label }}: {{ modelValue }}</button>',
};
const Button = {
  inheritAttrs: true,
  props: ['disabled', 'iconOnly', 'tooltip', 'tooltipDisabled', 'icon', 'variant'],
  emits: ['click'],
  template:
    '<button v-bind="$attrs" :disabled="disabled" :data-variant="variant" :data-icon-only="iconOnly ? \'true\' : undefined" :data-tooltip="tooltip || undefined" :data-tooltip-disabled="tooltipDisabled ? \'true\' : undefined" :data-icon="icon?.name" @click="$emit(\'click\', $event)"><component v-if="icon" :is="icon" class="stub-icon" /><slot name="icon" /><slot /></button>',
};
const PreviewQualityPopover = {
  props: ['modelValue', 'performanceSnapshot'],
  emits: ['update:modelValue'],
  template:
    '<div class="preview-quality-popover-stub" :data-quality="modelValue" :data-status="performanceSnapshot?.status || \'idle\'" />',
};
describe('TimelineToolbar', () => {
  const mountHistory = (props = {}) =>
    mount(TimelineToolbar, {
      props: { currentTime: 0, duration: 100, isPlaying: false, zoomLevel: 100, ...props },
      global: { stubs: { Popover, BigSlider, Button, PreviewQualityPopover } },
    });

  it('places shared undo and redo immediately beside snapping and forwards both actions', async () => {
    const wrapper = mountHistory({ canUndo: true, canRedo: true });
    expect(wrapper.get('.toolbar-snap-btn').element.nextElementSibling).toBe(wrapper.get('.history-actions').element);
    expect(wrapper.findComponent(EditorHistoryControls).props('tooltipPosition')).toBe('top');
    await wrapper.get('button[aria-label="Undo (Ctrl+Z)"]').trigger('click');
    await wrapper.get('button[aria-label="Redo (Ctrl+Y)"]').trigger('click');
    expect(wrapper.emitted('undo')).toEqual([[]]);
    expect(wrapper.emitted('redo')).toEqual([[]]);
    wrapper.unmount();
  });

  it('switches linked editing on and off', async () => {
    const wrapper = mountHistory({ isLinkedEditing: true });
    const button = wrapper.get('.toolbar-linked-btn');
    expect(button.attributes()).toMatchObject({ 'aria-pressed': 'true', 'data-variant': 'selected' });
    await button.trigger('click');
    expect(wrapper.emitted('update:isLinkedEditing')).toEqual([[false]]);
    await wrapper.setProps({ isLinkedEditing: false });
    expect(button.attributes()).toMatchObject({ 'aria-pressed': 'false', 'data-variant': 'ghost' });
    await button.trigger('click');
    expect(wrapper.emitted('update:isLinkedEditing')).toEqual([[false], [true]]);
    wrapper.unmount();
  });

  it('follows each history stack availability without allowing disabled actions', async () => {
    const wrapper = mountHistory({ canUndo: false, canRedo: true });
    await wrapper.get('button[aria-label="Undo (Ctrl+Z)"]').trigger('click');
    expect(wrapper.emitted('undo')).toBeUndefined();
    await wrapper.setProps({ canUndo: true, canRedo: false });
    await wrapper.get('button[aria-label="Undo (Ctrl+Z)"]').trigger('click');
    await wrapper.get('button[aria-label="Redo (Ctrl+Y)"]').trigger('click');
    expect(wrapper.emitted('undo')).toEqual([[]]);
    expect(wrapper.emitted('redo')).toBeUndefined();
    wrapper.unmount();
  });

  it('disables history during loading and hides editing actions in fullscreen preview', async () => {
    const wrapper = mountHistory({ loading: true, canUndo: true, canRedo: true });
    for (const button of wrapper.findAll('.history-actions button')) {
      expect(button.attributes('disabled')).toBeDefined();
      await button.trigger('click');
    }
    expect(wrapper.emitted('undo')).toBeUndefined();
    expect(wrapper.emitted('redo')).toBeUndefined();
    await wrapper.setProps({ loading: false, isCanvasFullscreen: true });
    expect(wrapper.find('.history-actions').exists()).toBe(false);
    expect(wrapper.find('.play-pause-btn').exists()).toBe(true);
    wrapper.unmount();
  });
  it('uses neutral snapping states and groups fullscreen with the view controls', async () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 0,
        duration: 100,
        isPlaying: false,
        zoomLevel: 100,
        isSnappingEnabled: true,
      },
      global: {
        stubs: {
          PopoverMenuButton,
          Popover,
          BigSlider,
          Button,
          PreviewQualityPopover,
        },
      },
    });
    expect(wrapper.get('.toolbar-snap-btn').attributes('data-variant')).toBe('selected');
    expect(wrapper.get('.toolbar-snap-btn').attributes('aria-pressed')).toBe('true');
    expect(wrapper.get('.right-section').find('.toolbar-fullscreen-btn').exists()).toBe(true);
    expect(wrapper.get('.zoom-label').text()).toBe('Timeline zoom');
    await wrapper.get('.toolbar-snap-btn').trigger('click');
    expect(wrapper.emitted('update:isSnappingEnabled')).toEqual([[false]]);
    await wrapper.setProps({ isSnappingEnabled: false });
    expect(wrapper.get('.toolbar-snap-btn').attributes('data-variant')).toBe('ghost');
    expect(wrapper.get('.toolbar-snap-btn').attributes('aria-pressed')).toBe('false');
  });

  it('emits canvas fullscreen and updates its tooltip and icon', async () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 0,
        duration: 100,
        isPlaying: false,
        zoomLevel: 100,
      },
      global: { stubs: { PopoverMenuButton, Popover, BigSlider, Button } },
    });
    const fullscreen = () => wrapper.get('.toolbar-fullscreen-btn');

    expect(fullscreen().attributes('data-tooltip')).toBe('Fullscreen preview');
    const enterIcon = fullscreen().html();
    expect(fullscreen().attributes('data-variant')).toBe('ghost');
    (fullscreen().element as HTMLButtonElement).focus();
    await fullscreen().trigger('click');
    expect(wrapper.emitted('toggle:canvas-fullscreen')).toHaveLength(1);
    expect(document.activeElement).not.toBe(fullscreen().element);

    await wrapper.setProps({ isCanvasFullscreen: true });
    expect(wrapper.find('.toolbar-fullscreen-btn').exists()).toBe(false);
    expect(wrapper.find('.left-section').exists()).toBe(false);
    expect(wrapper.find('.right-section').exists()).toBe(false);
    expect(wrapper.get('.timeline-toolbar').classes()).toContain('is-canvas-fullscreen');
    expect(wrapper.html()).not.toContain(enterIcon);
  });

  it('marks fullscreen state on the toolbar while keeping playback controls available', async () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 0,
        duration: 100,
        isPlaying: false,
        zoomLevel: 100,
        isCanvasFullscreen: true,
      },
      global: {
        stubs: {
          PopoverMenuButton,
          Popover,
          BigSlider,
          Button,
          PreviewQualityPopover,
        },
      },
    });

    expect(wrapper.get('.timeline-toolbar').classes()).toContain('is-canvas-fullscreen');
    expect(wrapper.find('.toolbar-fullscreen-btn').exists()).toBe(false);
    expect(wrapper.find('.left-section').exists()).toBe(false);
    expect(wrapper.find('.right-section').exists()).toBe(false);
    expect(wrapper.find('.center-section').exists()).toBe(true);
    expect(wrapper.find('.play-pause-btn').exists()).toBe(true);
    expect(wrapper.find('.time-display-container').exists()).toBe(true);
  });

  it('passes the live performance snapshot to the preview quality control', () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 0,
        duration: 100,
        isPlaying: true,
        zoomLevel: 100,
        previewQuality: 'full',
        performanceSnapshot: {
          status: 'warning',
          scores: { ui: 0.7, worker: 0.2, audio: 0.2, media: 0.2 },
          activity: { playback: true, media: true },
          samples: [],
          issues: ['ui'],
          recommendation: 'half',
        },
      },
      global: {
        stubs: {
          PopoverMenuButton,
          Popover,
          BigSlider,
          Button,
          PreviewQualityPopover,
        },
      },
    });

    expect(wrapper.get('.preview-quality-popover-stub').attributes('data-status')).toBe('warning');
    expect(wrapper.get('.preview-quality-popover-stub').attributes('data-quality')).toBe('full');
  });

  it('formats time cleanly, controls playback, adds elements and adjusts zoom', async () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 65.12,
        duration: 125.5,
        isPlaying: false,
        zoomLevel: 200,
      },
      global: { stubs: { PopoverMenuButton, Popover, BigSlider, Button } },
    });
    expect(wrapper.get('.time-current').text()).toBe('01:05');
    expect(wrapper.get('.time-total').text()).toBe('02:05');
    await wrapper.findAll('.nav-controls button')[0].trigger('click');
    await wrapper.findAll('.nav-controls button')[1].trigger('click');
    await wrapper.findAll('.nav-controls button')[2].trigger('click');

    // Double clicking percentage resets zoom
    await wrapper.get('.zoom-percent-trigger').trigger('dblclick');
    // Zoom out button
    await wrapper.findAll('.zoom-controls button')[0].trigger('click');
    // Zoom in button
    await wrapper.findAll('.zoom-controls button')[3].trigger('click');
    // BigSlider inside popover
    await wrapper.get('.big-slider-stub').trigger('click');

    expect(wrapper.find('.add-menu-stub').exists()).toBe(false);
    expect(wrapper.emitted('update:currentTime')).toEqual([[0], [125.5]]);
    expect(wrapper.emitted('update:isPlaying')).toEqual([[true]]);
    expect(wrapper.emitted('update:zoomLevel')).toContainEqual([100]);
    expect(wrapper.emitted('update:zoomLevel')).toContainEqual([150]);
    expect(wrapper.emitted('update:zoomLevel')).toContainEqual([250]);
    expect(wrapper.emitted('update:zoomLevel')).toContainEqual([275]);
  });

  it('keeps the toolbar height while loading and swaps controls for an animated skeleton', async () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 0,
        duration: 100,
        isPlaying: false,
        zoomLevel: 100,
        loading: true,
      },
      global: { stubs: { PopoverMenuButton, Popover, BigSlider, Button } },
    });

    expect(wrapper.find('.timeline-toolbar').exists()).toBe(true);
    expect(wrapper.find('.shimmer-animated-gradient').exists()).toBe(true);
    expect(wrapper.get('.timeline-toolbar-loading-skeleton').attributes('style')).toContain('height: 36px');
    expect(wrapper.classes()).toContain('is-loading');
    expect(wrapper.find('.nav-controls').exists()).toBe(true);

    await wrapper.setProps({ loading: false });
    await wrapper.vm.$nextTick();
    expect(wrapper.classes()).not.toContain('is-loading');
    expect(wrapper.find('.shimmer-animated-gradient').exists()).toBe(false);
    expect(wrapper.find('.nav-controls').exists()).toBe(true);
  });

  it('formats hours properly when video is over 1 hour', async () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 3665,
        duration: 7200,
        isPlaying: false,
        zoomLevel: 100,
      },
      global: { stubs: { PopoverMenuButton, Popover, BigSlider, Button } },
    });
    expect(wrapper.get('.time-current').text()).toBe('01:01:05');
    expect(wrapper.get('.time-total').text()).toBe('02:00:00');
  });

  it('emits split event when clicked and respects canSplit prop', async () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 10,
        duration: 100,
        isPlaying: false,
        zoomLevel: 100,
        canSplit: true,
      },
      global: { stubs: { PopoverMenuButton, Popover, BigSlider, Button } },
    });
    await wrapper.get('.toolbar-split-btn').trigger('click');
    expect(wrapper.emitted('split')).toHaveLength(1);

    await wrapper.setProps({ canSplit: false });
    expect(wrapper.get('.toolbar-split-btn').attributes('disabled')).toBeDefined();
  });

  it('uses stepped zoom controls through the full 3200% range', async () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 0,
        duration: 100,
        isPlaying: false,
        zoomLevel: 100,
      },
      global: { stubs: { PopoverMenuButton, Popover, BigSlider, Button } },
    });
    const zoomIn = () => wrapper.findAll('.zoom-controls button')[3]!;

    await zoomIn().trigger('click');
    expect(wrapper.emitted('update:zoomLevel')).toContainEqual([150]);
    await wrapper.setProps({ zoomLevel: 450 });
    await zoomIn().trigger('click');
    expect(wrapper.emitted('update:zoomLevel')).toContainEqual([500]);
    await wrapper.setProps({ zoomLevel: 900 });
    await zoomIn().trigger('click');
    expect(wrapper.emitted('update:zoomLevel')).toContainEqual([1_000]);
    await wrapper.setProps({ zoomLevel: 3_000 });
    await zoomIn().trigger('click');
    expect(wrapper.emitted('update:zoomLevel')).toContainEqual([3_200]);
    await wrapper.setProps({ zoomLevel: 3_200 });
    expect(zoomIn().attributes('disabled')).toBeDefined();
  });

  it.each([
    ['full', '1x', 'Full resolution', '1x'],
    ['half', '1/2', 'Half resolution', '1/2'],
    ['quarter', '1/4', 'Quarter resolution', '1/4'],
  ] as const)(
    'shows a compact %s preview-quality indicator with a translated accessible label',
    (quality, indicator, label, tooltipLabel) => {
      const wrapper = mount(TimelineToolbar, {
        props: {
          currentTime: 0,
          duration: 100,
          isPlaying: false,
          zoomLevel: 100,
          previewQuality: quality,
        },
        global: { stubs: { PopoverMenuButton, Popover, BigSlider, Button } },
      });

      const trigger = wrapper.get('.preview-quality-trigger');
      expect(trigger.get('.preview-quality-indicator').text()).toBe(indicator);
      expect(trigger.attributes('data-tooltip')).toBe(`Preview quality: ${tooltipLabel}`);
      expect(trigger.attributes('aria-label')).toBe(`Preview quality: ${label}`);
    },
  );

  it('disables the trigger tooltip while the quality popover is open', () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 0,
        duration: 100,
        isPlaying: false,
        zoomLevel: 100,
        previewQuality: 'quarter',
      },
      global: {
        stubs: { PopoverMenuButton, Popover: OpenPopover, BigSlider, Button },
      },
    });

    const trigger = wrapper.get('.preview-quality-trigger');
    expect(trigger.get('.preview-quality-indicator').text()).toBe('1/4');
    expect(trigger.attributes('data-tooltip')).toBe('Preview quality: 1/4');
    expect(trigger.attributes('data-tooltip-disabled')).toBe('true');
  });

  it('keeps the popover light while exposing the hint through an info tooltip', async () => {
    const wrapper = mount(TimelineToolbar, {
      props: {
        currentTime: 0,
        duration: 100,
        isPlaying: false,
        zoomLevel: 100,
        previewQuality: 'half',
      },
      global: { stubs: { PopoverMenuButton, Popover, BigSlider, Button } },
    });

    expect(wrapper.get('.preview-quality-heading').text()).toBe('Preview quality');
    expect(wrapper.find('.preview-quality-heading small').exists()).toBe(false);
    const infoButton = wrapper.get('.preview-quality-heading button');
    expect(infoButton.find('.stub-icon').exists()).toBe(true);
    expect(infoButton.attributes('data-tooltip')).toBe('Preview only. Export stays full quality.');
    expect(infoButton.attributes('aria-label')).toBe('Preview only. Export stays full quality.');

    const options = wrapper.findAll('.preview-quality-option');
    expect(options).toHaveLength(3);
    expect(options.map((option) => option.attributes('role'))).toEqual(['radio', 'radio', 'radio']);
    expect(options.map((option) => option.text())).toEqual(['1x', '1/2', '1/4']);
    expect(options.map((option) => option.attributes('aria-label'))).toEqual([
      'Full resolution',
      'Half resolution',
      'Quarter resolution',
    ]);
    expect(options.find((option) => option.classes('active'))?.text()).toBe('1/2');
    expect(options.find((option) => option.classes('active'))?.attributes('aria-checked')).toBe('true');

    for (const [index, option] of options.entries()) {
      await option.trigger('click');
      expect(wrapper.findAll('.preview-quality-option')).toHaveLength(3);
      await wrapper.setProps({
        previewQuality: (['full', 'half', 'quarter'] as const)[index],
      });
      expect(wrapper.findAll('.preview-quality-option')[index]?.attributes('aria-checked')).toBe('true');
    }
    expect(wrapper.emitted('update:previewQuality')).toEqual([['full'], ['half'], ['quarter']]);
  });
});

it('shows a seek bar only in fullscreen and relays scrubbing and exact seeks to the editor', async () => {
  const wrapper = mount(TimelineToolbar, {
    props: { currentTime: 12, duration: 120, isPlaying: false, zoomLevel: 100 },
    global: { stubs: { Popover, BigSlider, Button, PreviewQualityPopover } },
  });
  expect(wrapper.find('input[aria-label="Seek in preview"]').exists()).toBe(false);
  await wrapper.setProps({ isCanvasFullscreen: true });
  const seek = wrapper.get('input[aria-label="Seek in preview"]');
  (seek.element as HTMLInputElement).value = '60';
  await seek.trigger('input');
  await seek.trigger('change');
  expect(wrapper.emitted('update:currentTime')).toEqual([
    [60, 'scrub'],
    [60, 'seek'],
  ]);
  expect(wrapper.find('.center-section').exists()).toBe(true);
  await wrapper.setProps({ isCanvasFullscreen: false });
  expect(wrapper.find('input[aria-label="Seek in preview"]').exists()).toBe(false);
});
