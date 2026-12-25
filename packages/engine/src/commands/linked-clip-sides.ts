import { createRecordingMediaLinkIndex } from '../composition/recording-media-links';
import { clipEndMs, type Clip, type ClipComposition } from '../shared/composition-types';
import { MIN_CLIP_DURATION_MS } from './clip-composition-validation';
import type { LinkedClipSide, LinkedClipSides } from './linked-clip-sides-types';

/**
 * Cut a set of linked clips at one timeline time. Every clip under the cut is divided, and the clips
 * before and after it become two independent links, even when their media start or end differently.
 */
export function linkedClipSides(
  composition: ClipComposition,
  ids: ReadonlySet<string>,
  sourceId: string,
  timeMs: number,
  idFactory: () => string,
): LinkedClipSides {
  const sides = new Map<string, LinkedClipSide>();
  for (const clip of composition.clips) {
    if (!ids.has(clip.id)) continue;
    const before = timeMs - clip.timelineStartMs;
    const after = clipEndMs(clip) - timeMs;
    const divided = clip.id === sourceId || (before >= MIN_CLIP_DURATION_MS && after >= MIN_CLIP_DURATION_MS);
    sides.set(clip.id, divided ? 'both' : before >= after ? 'left' : 'right');
  }
  const sideOf = (clipId: string) => sides.get(clipId);
  const index = createRecordingMediaLinkIndex(composition);
  if (sides.size === 1) {
    // Both halves keep the links of a clip cut on its own. Tracks point to one screen clip, so the
    // halves of a screen need a shared group to stay linked.
    const source = composition.clips.find((clip) => clip.id === sourceId);
    const shared = source?.kind === 'screen' && !source.groupId && index.linkedClips(sourceId).length > 1;
    const link = shared ? { groupId: idFactory() } : {};
    return { sideOf, left: () => link, right: () => link };
  }

  const members = composition.clips.filter((clip) => sides.has(clip.id));
  const explicitOwner = (clip: Clip) =>
    clip.recordingClipId && sides.has(clip.recordingClipId) ? clip.recordingClipId : undefined;
  const owners = new Map(members.map((clip) => [clip.id, index.owner(clip)?.id ?? explicitOwner(clip)]));
  const ownerSide = (clipId: string) => {
    const owner = owners.get(clipId);
    return owner ? sides.get(owner) : undefined;
  };
  const leftMembers = members.filter((clip) => sides.get(clip.id) !== 'right');
  const rightMembers = members.filter((clip) => sides.get(clip.id) !== 'left');
  const rightGroupId = rightMembers.length > 1 ? idFactory() : undefined;
  // Tracks can be linked only through their screen clip. Keep them together when it moves to the right.
  const losesOwner = leftMembers.some((clip) => ownerSide(clip.id) === 'right');
  const leftGroupId =
    losesOwner && leftMembers.length > 1
      ? (leftMembers.find((clip) => clip.groupId)?.groupId ?? idFactory())
      : undefined;
  return {
    sideOf,
    left: (clip) => ({
      ...(leftGroupId ? { groupId: leftGroupId } : {}),
      ...(ownerSide(clip.id) === 'right' ? { recordingClipId: null } : {}),
    }),
    right: (clip, rightIds) => {
      const owner = owners.get(clip.id);
      const side = ownerSide(clip.id);
      return {
        groupId: rightGroupId,
        ...(owner ? { recordingClipId: side === 'left' ? null : (rightIds.get(owner) ?? owner) } : {}),
      };
    },
  };
}
