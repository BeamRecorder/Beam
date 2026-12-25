import {
  clipEndMs,
  isColorClip,
  isCompositingClip,
  isShapeClip,
  isVisualClip,
  type Clip,
  type ClipComposition,
} from '@beam/engine/shared/composition-types';
import { MIN_CLIP_DURATION_MS } from './clip-composition-validation';
import { byId, LINKED_EDGE_SLACK_MS, targetIds } from './clip-targets';
import type { ClipTrimPlan } from './clip-trim-plan-types';
import { trimClipTiming } from './trim-clip-timing';
import { visualTrimBounds } from './visual-track-layout';
import { downstreamVisualTrackRippleIds } from './visual-track-ripple';

/** Edges cut together are equal; changing speed can round them apart. */
const SAME_EDGE_MS = 2;

const hasUnlimitedDuration = (clip: Clip) =>
  clip.kind === 'caption' ||
  isColorClip(clip) ||
  isShapeClip(clip) ||
  clip.kind === 'blur' ||
  (isVisualClip(clip) && (clip.kind === 'image' || clip.freezeFrameSourceMs !== undefined));

/** How far the recorded media of a clip reaches past its edge on the timeline. */
const mediaLimit = (composition: ClipComposition, clip: Clip, edge: 'start' | 'end') => {
  const rate = Math.max(0.01, clip.playbackRate);
  if (edge === 'start') return hasUnlimitedDuration(clip) ? 0 : clip.timelineStartMs - clip.sourceInMs / rate;
  const durationMs =
    hasUnlimitedDuration(clip) || !('assetId' in clip)
      ? undefined
      : composition.assets.find((asset) => asset.id === clip.assetId)?.durationMs;
  if (durationMs === undefined) return Infinity;
  return clipEndMs(clip) + Math.max(0, durationMs - (clip.sourceInMs + clip.sourceDurationMs)) / rate;
};

/**
 * Resolve one trim gesture. Linked clips follow while their edge lies in the removed part, and grow
 * back with the edge they were cut at. Each one stops at the end of its own recorded media.
 */
export function planClipTrim(
  composition: ClipComposition,
  clipId: string,
  edge: 'start' | 'end',
  linked = true,
): ClipTrimPlan {
  const source = byId(composition, clipId);
  const edgeOf = (clip: Clip) => (edge === 'start' ? clip.timelineStartMs : clipEndMs(clip));
  const originalEdge = edgeOf(source);
  const ids = new Set(targetIds(composition, clipId, linked));
  const members = composition.clips.filter((clip) => ids.has(clip.id));
  // Positive distances lie past the edited edge, negative ones inside the clip being trimmed.
  const outside = (clip: Clip) => (edge === 'start' ? originalEdge - edgeOf(clip) : edgeOf(clip) - originalEdge);
  const touchesSource = (clip: Clip) =>
    edge === 'start' ? clipEndMs(clip) > originalEdge : clip.timelineStartMs < originalEdge;
  const followers = members.filter(
    (clip) => clip.id === clipId || (touchesSource(clip) && outside(clip) <= LINKED_EDGE_SLACK_MS),
  );
  const aligned = followers.filter((clip) => clip.id === clipId || Math.abs(outside(clip)) <= SAME_EDGE_MS);
  const alignedIds = new Set(aligned.map((clip) => clip.id));
  const trimmedIds = new Set(
    followers.filter((clip) => Math.abs(outside(clip)) <= LINKED_EDGE_SLACK_MS).map((clip) => clip.id),
  );

  const trackBounds = visualTrimBounds(composition.clips, alignedIds, edge);
  const ripplesFreeze =
    edge === 'end' && aligned.some((clip) => isVisualClip(clip) && clip.freezeFrameSourceMs !== undefined);
  const rippleIds =
    edge === 'end'
      ? downstreamVisualTrackRippleIds(composition.clips, alignedIds, originalEdge, linked)
      : new Set<string>();
  const rippled = composition.clips.filter((clip) => rippleIds.has(clip.id));
  const limits = new Map(aligned.map((clip) => [clip.id, mediaLimit(composition, clip, edge)]));
  const neighbours = new Map(
    aligned.map((clip) => [
      clip.id,
      composition.clips.filter(
        (entry) =>
          entry.id !== clip.id &&
          isCompositingClip(entry) &&
          isCompositingClip(clip) &&
          entry.trackId === clip.trackId &&
          (edge === 'start' ? clipEndMs(entry) <= clip.timelineStartMs : entry.timelineStartMs >= clipEndMs(clip)),
      ),
    ]),
  );

  const extendedEdge = (clip: Clip, target: number, rippleDelta: number) => {
    const limit = limits.get(clip.id)!;
    const siblings = neighbours.get(clip.id)!;
    if (edge === 'start') return Math.max(target, Math.ceil(limit), 0, ...siblings.map(clipEndMs));
    return Math.min(
      target,
      Math.floor(limit),
      ...siblings.map((entry) => entry.timelineStartMs + (rippleIds.has(entry.id) ? rippleDelta : 0)),
    );
  };

  const sourceLimit = mediaLimit(composition, source, edge);
  const minMs =
    edge === 'start'
      ? Math.ceil(Math.max(0, sourceLimit, visualTrimBounds(composition.clips, new Set([clipId]), edge).min))
      : source.timelineStartMs + MIN_CLIP_DURATION_MS;
  const maxMs =
    edge === 'start'
      ? clipEndMs(source) - MIN_CLIP_DURATION_MS
      : Math.floor(isVisualClip(source) ? sourceLimit : Math.min(sourceLimit, trackBounds.max));

  return {
    minMs,
    maxMs,
    trimmedIds,
    movingIds: new Set([...followers.map((clip) => clip.id), ...rippleIds]),
    clipsAt: (target) => {
      const removes = edge === 'start' ? target > originalEdge : target < originalEdge;
      const ripples = edge === 'end' && (ripplesFreeze || (isVisualClip(source) && target > trackBounds.max));
      const rippleDelta = ripples ? target - originalEdge : 0;
      const trimmed = followers.map((clip) => {
        if (clip.id === clipId) return trimClipTiming(clip, edge, target);
        if (target === originalEdge) return clip;
        if (!removes) {
          if (!alignedIds.has(clip.id)) return clip;
          const extended = extendedEdge(clip, target, rippleDelta);
          const grows = edge === 'start' ? extended < edgeOf(clip) : extended > edgeOf(clip);
          return grows ? trimClipTiming(clip, edge, extended) : clip;
        }
        if (clip.timelineStartMs >= target || clipEndMs(clip) <= target) return clip;
        const cut =
          edge === 'start'
            ? Math.min(target, clipEndMs(clip) - MIN_CLIP_DURATION_MS)
            : Math.max(target, clip.timelineStartMs + MIN_CLIP_DURATION_MS);
        const shrinks = edge === 'start' ? cut > edgeOf(clip) : cut < edgeOf(clip);
        return shrinks ? trimClipTiming(clip, edge, cut) : clip;
      });
      return [
        ...trimmed,
        ...rippled.map((clip) =>
          rippleDelta ? { ...clip, timelineStartMs: clip.timelineStartMs + rippleDelta } : clip,
        ),
      ];
    },
  };
}
