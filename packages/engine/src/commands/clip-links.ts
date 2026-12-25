import { createRecordingMediaLinkIndex, recordingLinkedClipIds } from '../composition/recording-media-links';
import { forkComposition } from '../document/immutable-document';
import { validateSceneEdit } from '../scene/scene-edit';
import { isAudioClip, type Clip, type ClipComposition } from '../shared/composition-types';
import { CompositionEngineError } from './clip-composition-validation';
import { byId, normalizeClipGroups } from './clip-targets';

const createId = () => crypto.randomUUID();
const recordedTrack = (clip: Clip) =>
  clip.kind === 'webcam' || (isAudioClip(clip) && ['microphone', 'system'].includes(clip.role));

/** Join clips, and everything already linked to them, so later edits apply to all of them. */
export function linkClips(composition: ClipComposition, clipIds: string[], groupId = createId()): ClipComposition {
  const next = forkComposition(composition);
  const unique = [...new Set(clipIds)];
  if (unique.length < 2) throw new CompositionEngineError('At least two clips are required for a group.');
  for (const id of unique) byId(next, id);
  const linked = new Set(recordingLinkedClipIds(next, unique));
  const sessions = new Map(next.assets.map((asset) => [asset.id, asset.sessionId]));
  const sessionOf = (clip: Clip) => ('assetId' in clip ? sessions.get(clip.assetId) : undefined);
  const screens = new Map(
    next.clips.flatMap((clip) => {
      const session = linked.has(clip.id) && clip.kind === 'screen' ? sessionOf(clip) : undefined;
      return session ? [[session, clip.id] as const] : [];
    }),
  );
  next.clips = next.clips.map((clip) => {
    if (!linked.has(clip.id)) return clip;
    // Linking again gives a detached camera or sound its recorded screen back.
    const screen =
      clip.recordingClipId === null && recordedTrack(clip) ? screens.get(sessionOf(clip) ?? '') : undefined;
    return { ...clip, groupId, ...(screen ? { recordingClipId: screen } : {}) };
  });
  validateSceneEdit(next, composition);
  return next;
}

/** Remove clips from their links. The clips they leave behind stay linked to each other. */
export function unlinkClips(
  composition: ClipComposition,
  clipIds: string[],
  idFactory: () => string = createId,
): ClipComposition {
  const next = forkComposition(composition);
  const removed = new Set(clipIds);
  for (const id of removed) byId(next, id);
  const index = createRecordingMediaLinkIndex(next);
  const owners = new Map(next.clips.map((clip) => [clip.id, index.owner(clip)?.id]));
  const regrouped = new Map<string, string>();
  for (const id of removed) {
    const remaining = index.linkedClips(id).filter((clip) => !removed.has(clip.id));
    if (remaining.length < 2 || !remaining.some((clip) => removed.has(owners.get(clip.id) ?? ''))) continue;
    const groupId = regrouped.get(remaining[0]!.id) ?? idFactory();
    for (const clip of remaining) regrouped.set(clip.id, groupId);
  }
  next.clips = normalizeClipGroups(
    next.clips.map((clip) => {
      if (removed.has(clip.id)) return { ...clip, groupId: undefined, recordingClipId: null };
      const groupId = regrouped.get(clip.id);
      const losesOwner = removed.has(owners.get(clip.id) ?? '');
      if (!groupId && !losesOwner) return clip;
      return { ...clip, ...(groupId ? { groupId } : {}), ...(losesOwner ? { recordingClipId: null } : {}) };
    }),
  );
  validateSceneEdit(next, composition);
  return next;
}
