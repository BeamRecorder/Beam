import { clipEndMs, type ClipComposition } from '../shared/composition-types';
import { CompositionEngineError } from '../commands/clip-composition-validation';
import { planClipTrim } from '../commands/clip-trim-plan';
import { prepareTimingPreview } from './timing-preview';
import type { ClipTrimPreviewFactory } from './clip-trim-preview-types';

/** A gesture borrows one base document; pointer updates touch only trimmed/rippled records. */
export function prepareClipTrimPreview(
  composition: ClipComposition,
  clipId: string,
  edge: 'start' | 'end',
  plan = planClipTrim(composition, clipId, edge),
): ClipTrimPreviewFactory {
  const preview = prepareTimingPreview(composition, plan.movingIds);
  let stationaryEnd = composition.durationMs ?? 0;
  for (const clip of composition.clips)
    if (!plan.movingIds.has(clip.id)) stationaryEnd = Math.max(stationaryEnd, clipEndMs(clip));

  return (timeMs) => {
    const target = Math.round(timeMs);
    if (!Number.isFinite(target) || target < plan.minMs || target > plan.maxMs)
      throw new CompositionEngineError('Invalid trim preview boundary.');
    const clips = plan.clipsAt(target);
    let durationMs = stationaryEnd;
    for (const clip of clips) durationMs = Math.max(durationMs, clipEndMs(clip));
    return { composition: preview(clips), clips, durationMs };
  };
}
