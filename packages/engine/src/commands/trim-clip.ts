import { forkComposition } from '../document/immutable-document';
import type { ClipComposition } from '@beam/engine/shared/composition-types';
import { CompositionEngineError, validateComposition } from '@beam/engine/commands/clip-composition-validation';
import { planClipTrim } from './clip-trim-plan';

const integer = (value: number) => Math.round(value);

export function clipTrimBounds(
  composition: ClipComposition,
  clipId: string,
  edge: 'start' | 'end',
  linked = true,
): { minMs: number; maxMs: number } {
  const { minMs, maxMs } = planClipTrim(composition, clipId, edge, linked);
  return { minMs, maxMs };
}

export function trimClip(
  composition: ClipComposition,
  clipId: string,
  edge: 'start' | 'end',
  timelineTimeMs: number,
  linked = true,
): ClipComposition {
  const next = forkComposition(composition);
  const plan = planClipTrim(next, clipId, edge, linked);
  const target = integer(timelineTimeMs);
  if (!Number.isFinite(target)) throw new CompositionEngineError('Invalid trim target time.');
  if (target < plan.minMs || target > plan.maxMs) throw new CompositionEngineError(`Invalid ${edge} trim boundary.`);
  const trimmed = new Map(plan.clipsAt(target).map((clip) => [clip.id, clip]));
  next.clips = next.clips.map((clip) => trimmed.get(clip.id) ?? clip);
  validateComposition(next);
  return next;
}
