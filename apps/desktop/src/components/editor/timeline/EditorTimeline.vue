<script setup lang="ts">
import { matchesAction } from '~/shortcuts/action-bindings';
import { onMounted, onUnmounted } from 'vue';
import TimelineTracks from './TimelineTracks.vue';
import type { ExportProgress } from '@beam/encoder/export-types';
import { DEFAULT_ZOOM_DURATION_MS, type ZoomElement } from '@beam/engine/zoom/zoom-types';
import type { ClipComposition } from '@beam/engine/shared/composition-types';
import { DEFAULT_OUTPUT_CANVAS, type OutputCanvasSettings } from '@beam/engine/layout/output-canvas';
import { EMPTY_CLIP_TRANSITIONS } from '@beam/engine/shared/clip-transitions';
import type {
  TimelineClipboardItem,
  TimelinePasteHighlight,
  TimelinePasteRequest,
} from './composables/timeline-clipboard-types';
import type {
  TimelinePlacementRequest,
  TimelineItemSelectionRequest,
  TimelineLinkRequest,
  TimelineSelectionIds,
  TimelineSelectionDelete,
  TimelineSelectionMove,
  TrackClipSelection,
  TrackZoomSelection,
} from './composables/timeline-tracks-types';
import type { AddVisualElementRequest } from '@beam/engine/composition/visual-element-types';
import type { CaptionPlacementRequest } from '@beam/engine/composition/caption-element-types';
import type { TimelineElementKind } from './timeline-element-types';
import type { LiveAudioDraft } from './composables/timeline-tracks-types';
import type { TimelineLockRequest, TimelineGap } from '@beam/engine/composition/timeline-lock-types';

const props = withDefaults(
  defineProps<{
    currentTime: number;
    duration: number;
    isPlaying: boolean;
    exportProgress?: ExportProgress | null;
    includeAudioInExport?: boolean;
    zoomElements: ZoomElement[];
    newZoomDurationMs?: number;
    selectedZoomId: string | null;
    selectedZoomIds?: string[];
    composition: ClipComposition;
    selectedClipId: string | null;
    selectedClipIds?: string[];
    zoomLevel: number;
    isSnappingEnabled?: boolean;
    projectId?: string | null;
    recentPaste?: TimelinePasteHighlight | null;
    canvas?: OutputCanvasSettings;
    controlsLocked?: boolean;
    voiceoverDraft?: LiveAudioDraft | null;
  }>(),
  {
    isSnappingEnabled: true,
    includeAudioInExport: true,
    newZoomDurationMs: DEFAULT_ZOOM_DURATION_MS,
    canvas: () => ({
      ...DEFAULT_OUTPUT_CANVAS,
      transitions: { ...EMPTY_CLIP_TRANSITIONS },
    }),
    selectedClipIds: () => [],
    selectedZoomIds: () => [],
    controlsLocked: false,
    voiceoverDraft: null,
  },
);
const emit = defineEmits<{
  (event: 'add:element', kind: TimelineElementKind): void;
  (event: 'update:currentTime', value: number): void;
  (event: 'update:isPlaying', value: boolean): void;
  (event: 'update:zoomLevel', value: number): void;
  (event: 'select:zoom', zoomId: string): void;
  (event: 'select:zoom-track', selection: TrackZoomSelection): void;
  (event: 'select:clip', clipId: string): void;
  (event: 'select:track', selection: TrackClipSelection): void;
  (event: 'select:item', selection: TimelineItemSelectionRequest): void;
  (event: 'select:all'): void;
  (event: 'lock:selection', request: TimelineLockRequest): void;
  (event: 'link:clips', request: TimelineLinkRequest): void;
  (event: 'remove:gap', gap: TimelineGap): void;
  (event: 'select:box', selection: TimelineSelectionIds): void;
  (event: 'toggle:clip', clipId: string): void;
  (event: 'delete:clips', clipIds: string[]): void;
  (event: 'delete:zoom', zoomId: string): void;
  (event: 'delete:selection', selection: TimelineSelectionDelete): void;
  (event: 'hold:clip', payload: { id: string; timeMs: number }): void;
  (event: 'trim:clip', payload: { id: string; edge: 'start' | 'end'; timeMs: number }): void;
  (event: 'move:clip', payload: { id: string; startMs: number }): void;
  (event: 'preview:composition', value: ClipComposition | null): void;
  (event: 'preview:zooms', value: ZoomElement[] | null): void;
  (event: 'trim:zoom', payload: { id: string; edge: 'start' | 'end'; timeMs: number }): void;
  (event: 'move:zoom', payload: { id: string; startMs: number; endMs: number }): void;
  (event: 'move:selection', payload: TimelineSelectionMove): void;
  (event: 'add:zoom', placement: TimelinePlacementRequest): void;
  (event: 'add:caption', placement: CaptionPlacementRequest): void;
  (event: 'add:visual-element', request: AddVisualElementRequest): void;
  (event: 'reorder:clip', payload: { id: string; targetIndex: number }): void;
  (event: 'reorder:caption', payload: { id: string; targetIndex: number }): void;
  (event: 'paste:item', payload: TimelinePasteRequest): void;
  (event: 'paste:error', message: string): void;
  (event: 'clipboard:copied', item: TimelineClipboardItem): void;
  (event: 'preview:canvas', value: OutputCanvasSettings | null): void;
  (event: 'update:canvas', value: OutputCanvasSettings): void;
  (event: 'open:canvas-transition', edge: 'entry' | 'exit'): void;
  (event: 'normalize:audio', clipIds: string[]): void;
}>();

const isEditorFocused = (active: Element | null) => {
  if (!(active instanceof HTMLElement)) return false;
  return ['input', 'textarea', 'select'].includes(active.tagName.toLowerCase()) || active.isContentEditable;
};

const handleKeyDown = (event: KeyboardEvent) => {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    props.controlsLocked ||
    document.querySelector('[role="dialog"][aria-modal="true"]')
  )
    return;
  if (matchesAction(event, 'editor.selectAll')) {
    if (isEditorFocused(document.activeElement)) return;
    event.preventDefault();
    emit('select:all');
    return;
  }
  if (!matchesAction(event, 'editor.playPause')) return;
  if (isEditorFocused(document.activeElement)) return;
  event.preventDefault();
  emit('update:isPlaying', !props.isPlaying);
};
onMounted(() => window.addEventListener('keydown', handleKeyDown));
onUnmounted(() => window.removeEventListener('keydown', handleKeyDown));
</script>

<template>
  <div class="timeline-island-container" :class="{ 'controls-locked': controlsLocked }">
    <div class="timeline-scale-content">
      <TimelineTracks
        :current-time="currentTime"
        :duration="duration"
        :is-playing="isPlaying"
        :zoom-level="zoomLevel"
        :export-progress="exportProgress"
        :include-audio-in-export="includeAudioInExport"
        :zoom-elements="zoomElements"
        :new-zoom-duration-ms="newZoomDurationMs"
        :selected-zoom-id="selectedZoomId"
        :selected-zoom-ids="selectedZoomIds"
        :composition="composition"
        :selected-clip-id="selectedClipId"
        :selected-clip-ids="selectedClipIds"
        :is-snapping-enabled="isSnappingEnabled"
        :project-id="projectId"
        :recent-paste="recentPaste"
        :canvas="canvas"
        :controls-locked="controlsLocked"
        :voiceover-draft="voiceoverDraft"
        @add:element="emit('add:element', $event)"
        @update:current-time="emit('update:currentTime', $event)"
        @update:zoom-level="emit('update:zoomLevel', $event)"
        @select:zoom="emit('select:zoom', $event)"
        @select:zoom-track="emit('select:zoom-track', $event)"
        @select:clip="emit('select:clip', $event)"
        @select:track="emit('select:track', $event)"
        @select:item="emit('select:item', $event)"
        @select:all="emit('select:all')"
        @lock:selection="emit('lock:selection', $event)"
        @link:clips="emit('link:clips', $event)"
        @remove:gap="emit('remove:gap', $event)"
        @select:box="emit('select:box', $event)"
        @toggle:clip="emit('toggle:clip', $event)"
        @delete:clips="emit('delete:clips', $event)"
        @delete:zoom="emit('delete:zoom', $event)"
        @delete:selection="emit('delete:selection', $event)"
        @hold:clip="emit('hold:clip', $event)"
        @trim:clip="emit('trim:clip', $event)"
        @move:clip="emit('move:clip', $event)"
        @preview:composition="emit('preview:composition', $event)"
        @preview:zooms="emit('preview:zooms', $event)"
        @trim:zoom="emit('trim:zoom', $event)"
        @move:zoom="emit('move:zoom', $event)"
        @move:selection="emit('move:selection', $event)"
        @add:zoom="emit('add:zoom', $event)"
        @add:caption="emit('add:caption', $event)"
        @add:visual-element="emit('add:visual-element', $event)"
        @reorder:clip="emit('reorder:clip', $event)"
        @reorder:caption="emit('reorder:caption', $event)"
        @paste:item="emit('paste:item', $event)"
        @paste:error="emit('paste:error', $event)"
        @clipboard:copied="emit('clipboard:copied', $event)"
        @preview:canvas="emit('preview:canvas', $event)"
        @update:canvas="emit('update:canvas', $event)"
        @open:canvas-transition="emit('open:canvas-transition', $event)"
        @normalize:audio="emit('normalize:audio', $event)"
      />
    </div>
  </div>
</template>

<style scoped>
.timeline-island-container {
  width: 100%;
  height: 100%;
  max-height: 100%;
  background: var(--color-bg-surface);
  border-radius: var(--radius-sm);
  border: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.timeline-island-container.controls-locked {
  pointer-events: none;
  opacity: 0.78;
}

.timeline-scale-content {
  zoom: var(--ui-scale-timeline, 1);
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}
</style>
