import { forkComposition } from '../document/immutable-document';
import { validateSceneEdit } from '../scene/scene-edit';
import { byId, normalizeClipGroups, targetIds } from './clip-targets';
import { linkedClipSides } from './linked-clip-sides';
import { CompositionEngineError } from './clip-composition-validation';
import { normalizeClipOrders } from './visual-track-layout';
import { normalizeClipTransitions } from '../shared/clip-transitions';
import { isVisualClip, clipEndMs, type Clip, type ClipComposition } from '../shared/composition-types';
const clone = forkComposition<ClipComposition>;
const finite = Number.isFinite;
const integer = Math.round;
const createId = () => crypto.randomUUID();

export function splitClip(
  composition: ClipComposition,
  clipId: string,
  timelineTimeMs: number,
  idFactory: () => string = createId,
  linked = true,
): ClipComposition {
  const next = clone(composition);
  const source = byId(next, clipId);
  const target = integer(timelineTimeMs);
  if (!finite(target) || target <= source.timelineStartMs || target >= clipEndMs(source))
    throw new CompositionEngineError('Split must be inside the clip.');
  const sides = linkedClipSides(next, new Set(targetIds(next, clipId, linked)), clipId, target, idFactory);
  const divided: Array<{ clip: Clip; rightId: string }> = [];
  const rightIds = new Map<string, string>();
  for (const clip of next.clips) {
    if (sides.sideOf(clip.id) !== 'both') continue;
    const rightId = idFactory();
    rightIds.set(clip.id, rightId);
    divided.push({ clip, rightId });
  }
  const additions = divided.map(({ clip, rightId }): Clip => {
    const offset = target - clip.timelineStartMs;
    const leftSourceDuration = integer(offset * clip.playbackRate);
    const freezeFrameSourceMs = isVisualClip(clip) ? clip.freezeFrameSourceMs : undefined;
    return {
      ...clip,
      id: rightId,
      timelineStartMs: target,
      timelineDurationMs: clip.timelineDurationMs - offset,
      sourceInMs: freezeFrameSourceMs ?? clip.sourceInMs + leftSourceDuration,
      sourceDurationMs: clip.sourceDurationMs - leftSourceDuration,
      transitions: normalizeClipTransitions(
        { entry: null, exit: clip.transitions?.exit ?? null },
        clip.timelineDurationMs - offset,
        clip.kind,
      ),
      ...sides.right(clip, rightIds),
    };
  });
  next.clips = next.clips.map((clip) => {
    const side = sides.sideOf(clip.id);
    if (!side) return clip;
    if (side === 'left') return { ...clip, ...sides.left(clip) };
    if (side === 'right') return { ...clip, ...sides.right(clip, rightIds) };
    const offset = target - clip.timelineStartMs;
    return {
      ...clip,
      timelineDurationMs: offset,
      sourceDurationMs: integer(offset * clip.playbackRate),
      transitions: normalizeClipTransitions({ entry: clip.transitions?.entry ?? null, exit: null }, offset, clip.kind),
      ...sides.left(clip),
    };
  });
  next.clips = normalizeClipOrders(normalizeClipGroups([...next.clips, ...additions]));
  validateSceneEdit(
    next,
    composition,
    new Map(
      divided.map(({ clip, rightId }) => [
        rightId,
        { sourceId: clip.id, localOffsetMs: target - clip.timelineStartMs },
      ]),
    ),
  );
  return next;
}
