import type { Clip } from '../shared/composition-types';

export interface ClipTrimPlan {
  minMs: number;
  maxMs: number;
  /** The trimmed clip and the linked clips whose edge belongs to the same moment. */
  trimmedIds: ReadonlySet<string>;
  /** Every clip a trim can change, including the clips pushed along by it. */
  movingIds: ReadonlySet<string>;
  /** Timing of all moving clips once the edge is at `timeMs`. */
  clipsAt(timeMs: number): Clip[];
}
