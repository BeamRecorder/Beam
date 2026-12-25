import type { ClipComposition } from '@beam/engine/shared/composition-types';
import type { ZoomElement } from '@beam/engine/zoom/zoom-types';

export type TimelineDeleteMode = 'lift' | 'ripple' | 'smart';

export interface TimelineSelectionIds {
  clipIds: readonly string[];
  zoomIds: readonly string[];
}

export interface TimelineRange {
  startMs: number;
  endMs: number;
}

export interface TimelineEditResult {
  composition: ClipComposition;
  zoomElements: ZoomElement[];
  rippleRange: TimelineRange | null;
}

export interface TimelineSelectionMoveSource {
  composition: ClipComposition;
  zoomElements: readonly ZoomElement[];
  selection: TimelineSelectionIds;
  /** False moves only the selected clips; linked clips stay where they are. */
  linked?: boolean;
}

export interface TimelineSelectionMoveResult extends TimelineEditResult {
  deltaMs: number;
}
