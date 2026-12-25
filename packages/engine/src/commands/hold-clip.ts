import type { SceneClipFragment } from '../scene/scene-types';
import { validateSceneEdit } from '../scene/scene-edit';
import { forkComposition } from '../document/immutable-document';
import { clipEndMs, isVisualClip, type Clip, type ClipComposition } from '@beam/engine/shared/composition-types';
import { normalizeClipTransitions } from '@beam/engine/shared/clip-transitions';
import { CompositionEngineError, MIN_CLIP_DURATION_MS } from '@beam/engine/commands/clip-composition-validation';
import { normalizeClipOrders } from '@beam/engine/commands/visual-track-layout';
import { downstreamVisualTrackRippleIds } from '@beam/engine/commands/visual-track-ripple';
import { normalizeClipGroups, targetIds } from './clip-targets';
import { linkedClipSides } from './linked-clip-sides';

export const HOLD_SEGMENT_DURATION_MS = 1_000;

const createId = (): string => crypto.randomUUID();
const isVideoClip = (composition: ClipComposition, clip: Clip) =>
  isVisualClip(clip) &&
  clip.kind !== 'image' &&
  composition.assets.some((asset) => asset.id === clip.assetId && asset.kind === 'video');

export function holdClipAtPlayhead(
  composition: ClipComposition,
  clipId: string,
  timelineTimeMs: number,
  idFactory: () => string = createId,
  linked = true,
): ClipComposition {
  const next = forkComposition(composition);
  const source = next.clips.find((clip) => clip.id === clipId);
  if (!source) throw new CompositionEngineError(`Unknown clip: ${clipId}`);
  if (!isVideoClip(next, source) || (isVisualClip(source) && source.freezeFrameSourceMs !== undefined))
    throw new CompositionEngineError('Only video clips can be held.');

  const target = Math.round(timelineTimeMs);
  if (
    !Number.isFinite(target) ||
    target < source.timelineStartMs + MIN_CLIP_DURATION_MS ||
    target > clipEndMs(source) - MIN_CLIP_DURATION_MS
  )
    throw new CompositionEngineError('Hold must be inside the clip.');

  const ids = new Set(targetIds(next, clipId, linked));
  const sides = linkedClipSides(next, ids, clipId, target, idFactory);
  const divided = next.clips.filter((clip) => sides.sideOf(clip.id) === 'both');
  const rippleIds = downstreamVisualTrackRippleIds(next.clips, ids, target, linked);
  const holdGroupId = divided.filter((clip) => isVideoClip(next, clip)).length > 1 ? idFactory() : undefined;
  const additions: Clip[] = [];
  const rightIds = new Map(divided.map((clip) => [clip.id, idFactory()]));
  const fragments = new Map<string, SceneClipFragment>();

  for (const clip of divided) {
    const offset = target - clip.timelineStartMs;
    const leftSourceDuration = Math.round(offset * clip.playbackRate);
    const rightDuration = clip.timelineDurationMs - offset;
    const rightId = rightIds.get(clip.id)!;
    const right = sides.right(clip, rightIds);
    fragments.set(rightId, { sourceId: clip.id, localOffsetMs: offset });
    additions.push({
      ...clip,
      id: rightId,
      timelineStartMs: target + HOLD_SEGMENT_DURATION_MS,
      timelineDurationMs: rightDuration,
      sourceInMs: clip.sourceInMs + leftSourceDuration,
      sourceDurationMs: clip.sourceDurationMs - leftSourceDuration,
      transitions: normalizeClipTransitions(
        { entry: null, exit: clip.transitions?.exit ?? null },
        rightDuration,
        clip.kind,
      ),
      ...right,
    });
    if (!isVideoClip(next, clip) || !isVisualClip(clip)) continue;
    const freezeFrameSourceMs = clip.sourceInMs + leftSourceDuration;
    const heldId = idFactory();
    fragments.set(heldId, { sourceId: clip.id, localOffsetMs: offset });
    additions.push({
      ...clip,
      id: heldId,
      timelineStartMs: target,
      timelineDurationMs: HOLD_SEGMENT_DURATION_MS,
      sourceInMs: freezeFrameSourceMs,
      sourceDurationMs: HOLD_SEGMENT_DURATION_MS,
      playbackRate: 1,
      transitions: { entry: null, exit: null },
      freezeFrameSourceMs,
      ...right,
      groupId: linked ? holdGroupId : clip.groupId,
    });
  }

  next.clips = next.clips.map((clip) => {
    const side = sides.sideOf(clip.id);
    const delayed = { ...clip, timelineStartMs: clip.timelineStartMs + HOLD_SEGMENT_DURATION_MS };
    if (!side) return rippleIds.has(clip.id) ? delayed : clip;
    if (side === 'right') return { ...delayed, ...sides.right(clip, rightIds) };
    if (side === 'left') return { ...clip, ...sides.left(clip) };
    const offset = target - clip.timelineStartMs;
    return {
      ...clip,
      timelineDurationMs: offset,
      sourceDurationMs: Math.round(offset * clip.playbackRate),
      transitions: normalizeClipTransitions({ entry: clip.transitions?.entry ?? null, exit: null }, offset, clip.kind),
      ...sides.left(clip),
    };
  });
  next.clips = normalizeClipOrders(normalizeClipGroups([...next.clips, ...additions]));
  validateSceneEdit(next, composition, fragments);
  return next;
}
