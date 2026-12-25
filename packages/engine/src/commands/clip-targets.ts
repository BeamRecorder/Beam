import { recordingLinkedClipIds } from '../composition/recording-media-links';
import type { Clip, ClipComposition } from '../shared/composition-types';
import { CompositionEngineError } from './clip-composition-validation';

/**
 * Separate capture devices never start and stop on the same millisecond. Clip edges this close to
 * the edited edge belong to the same moment of the recording.
 */
export const LINKED_EDGE_SLACK_MS = 1_000;

export const byId = (composition: ClipComposition, clipId: string) => {
  const clip = composition.clips.find((entry) => entry.id === clipId);
  if (!clip) throw new CompositionEngineError(`Unknown clip: ${clipId}`);
  return clip;
};

/** Clips changed by an edit on one clip: everything linked to it, or only the clip itself. */
export const targetIds = (composition: ClipComposition, clipId: string, linked = true) => {
  byId(composition, clipId);
  return linked ? recordingLinkedClipIds(composition, [clipId]) : [clipId];
};

/** A link needs two clips; drop the group of a clip that lost every partner. */
export const normalizeClipGroups = (clips: Clip[]): Clip[] => {
  const counts = new Map<string, number>();
  for (const clip of clips) if (clip.groupId) counts.set(clip.groupId, (counts.get(clip.groupId) ?? 0) + 1);
  return clips.map((clip) => (clip.groupId && counts.get(clip.groupId) === 1 ? { ...clip, groupId: undefined } : clip));
};
