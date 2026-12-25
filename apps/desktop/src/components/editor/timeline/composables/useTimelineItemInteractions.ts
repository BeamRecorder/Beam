import { matchesGesture } from '~/shortcuts/action-bindings';
import { recordingMoveSelection } from '@beam/engine/composition/recording-sidecars';
import { selectionHasLocks } from '@beam/engine/composition/timeline-locks';
import { computed, onBeforeUnmount } from 'vue';
import { isLinkedEditing } from '~/components/editor/composables/linked-editing';
import type { TimelineItemKind, TimelineSelectionIntent } from './timeline-tracks-types';
import type { TimelineItemInteractions, TimelineItemInteractionsOptions } from './timeline-item-interactions-types';
import type { Clip } from '@beam/engine/shared/composition-types';
import type { ZoomElement } from '@beam/engine/zoom/zoom-types';
export type { TimelineItemInteractions } from './timeline-item-interactions-types';

const selectionIntent = (event: MouseEvent): TimelineSelectionIntent =>
  matchesGesture(event, 'rangeSelection') ? 'range' : matchesGesture(event, 'addSelection') ? 'toggle' : 'replace';

export function useTimelineItemInteractions(options: TimelineItemInteractionsOptions): TimelineItemInteractions {
  const selectedClipIdSet = computed(
    () =>
      new Set(
        options.props.selectedClipIds?.length
          ? options.props.selectedClipIds
          : options.props.selectedClipId
            ? [options.props.selectedClipId]
            : [],
      ),
  );
  const selectedZoomIdSet = computed(
    () =>
      new Set(
        options.props.selectedZoomIds?.length
          ? options.props.selectedZoomIds
          : options.props.selectedZoomId
            ? [options.props.selectedZoomId]
            : [],
      ),
  );
  const selectedClipList = computed(() => [...selectedClipIdSet.value]);
  const selectedZoomList = computed(() => [...selectedZoomIdSet.value]);
  let suppressClick = false;
  let stopTracking = () => {};
  const trackDrag = (start: PointerEvent) => {
    stopTracking();
    suppressClick = false;
    const move = (event: PointerEvent) => {
      if (
        event.pointerId === start.pointerId &&
        Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) >= 4
      )
        suppressClick = true;
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId !== start.pointerId) return;
      if (event.type === 'pointerup') move(event);
      else suppressClick = false;
      stopTracking();
    };
    stopTracking = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };
  onBeforeUnmount(() => stopTracking());
  const selectItem = (kind: TimelineItemKind, id: string, event: MouseEvent) => {
    if (suppressClick) {
      suppressClick = false;
      if (event.detail !== 0) return;
    }
    options.emit('select:item', { kind, id, intent: selectionIntent(event) });
  };
  const startClipMove = (event: PointerEvent, clip: Clip) => {
    suppressClick = false;
    if (event.button > 0 || matchesGesture(event, 'rangeSelection') || matchesGesture(event, 'addSelection')) return;
    trackDrag(event);
    if (!selectedClipIdSet.value.has(clip.id)) {
      options.emit('select:item', {
        kind: 'clip',
        id: clip.id,
        intent: 'replace',
      });
    }
    if (
      selectionHasLocks(
        options.props.composition,
        options.props.zoomElements,
        recordingMoveSelection(
          options.props.composition,
          options.props.zoomElements,
          {
            clipIds: selectedClipIdSet.value.has(clip.id) ? [...selectedClipIdSet.value] : [clip.id],
            zoomIds: selectedClipIdSet.value.has(clip.id) ? [...selectedZoomIdSet.value] : [],
          },
          isLinkedEditing.value,
        ),
      )
    )
      return;
    options.beginClipMove(event, clip);
  };
  const startZoomMove = (event: PointerEvent, zoom: ZoomElement) => {
    suppressClick = false;
    if (event.button > 0 || matchesGesture(event, 'rangeSelection') || matchesGesture(event, 'addSelection')) return;
    trackDrag(event);
    if (!selectedZoomIdSet.value.has(zoom.id)) {
      options.emit('select:item', {
        kind: 'zoom',
        id: zoom.id,
        intent: 'replace',
      });
    }
    if (
      selectionHasLocks(
        options.props.composition,
        options.props.zoomElements,
        recordingMoveSelection(
          options.props.composition,
          options.props.zoomElements,
          {
            clipIds: selectedZoomIdSet.value.has(zoom.id) ? [...selectedClipIdSet.value] : [],
            zoomIds: selectedZoomIdSet.value.has(zoom.id) ? [...selectedZoomIdSet.value] : [zoom.id],
          },
          isLinkedEditing.value,
        ),
      )
    )
      return;
    options.beginZoomMove(event, zoom);
  };

  return {
    selectedClipIdSet,
    selectedZoomIdSet,
    selectedClipList,
    selectedZoomList,
    selectItem,
    startClipMove,
    startZoomMove,
  };
}
