import type { Clip } from '../shared/composition-types';

/** Where a linked clip lies relative to a cut. `both` means the cut goes through it. */
export type LinkedClipSide = 'left' | 'right' | 'both';

export interface LinkedClipSides {
  sideOf(clipId: string): LinkedClipSide | undefined;
  /** Link fields of a clip, or clip fragment, that stays before the cut. */
  left(clip: Clip): Partial<Pick<Clip, 'groupId' | 'recordingClipId'>>;
  /** Link fields of a clip, or clip fragment, that belongs after the cut. */
  right(clip: Clip, rightIds: ReadonlyMap<string, string>): Partial<Pick<Clip, 'groupId' | 'recordingClipId'>>;
}
