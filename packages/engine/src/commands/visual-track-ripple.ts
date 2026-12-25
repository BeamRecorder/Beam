import { isCompositingClip, type Clip } from '@beam/engine/shared/composition-types';

/** Clips pushed along after an edit. Unless `linked` is off, the tracks linked to them follow. */
export function downstreamVisualTrackRippleIds(
  clips: Clip[],
  editedIds: ReadonlySet<string>,
  boundaryMs: number,
  linked = true,
): Set<string> {
  const trackIds = new Set(
    clips.flatMap((clip) => (editedIds.has(clip.id) && isCompositingClip(clip) && clip.trackId ? [clip.trackId] : [])),
  );
  const direct = clips.filter(
    (clip) =>
      !editedIds.has(clip.id) &&
      clip.timelineStartMs >= boundaryMs &&
      isCompositingClip(clip) &&
      clip.trackId !== undefined &&
      trackIds.has(clip.trackId),
  );
  const directIds = new Set(direct.map((clip) => clip.id));
  const linkedGroupIds = new Set(linked ? direct.flatMap((clip) => (clip.groupId ? [clip.groupId] : [])) : []);
  return new Set(
    clips.flatMap((clip) =>
      !editedIds.has(clip.id) &&
      clip.timelineStartMs >= boundaryMs &&
      (directIds.has(clip.id) || (clip.groupId && linkedGroupIds.has(clip.groupId)))
        ? [clip.id]
        : [],
    ),
  );
}
