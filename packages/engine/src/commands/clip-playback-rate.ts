import { forkComposition } from '../document/immutable-document';
import { validateSceneEdit } from '../scene/scene-edit';
import { EMPTY_CLIP_TRANSITIONS, normalizeClipTransitions } from '../shared/clip-transitions';
import {
  clipEndMs,
  isAudioClip,
  isCompositingClip,
  isVisualClip,
  type Clip,
  type ClipComposition,
} from '../shared/composition-types';
import {
  CompositionEngineError,
  MAX_PLAYBACK_RATE,
  MIN_CLIP_DURATION_MS,
  MIN_PLAYBACK_RATE,
} from './clip-composition-validation';
import { byId, LINKED_EDGE_SLACK_MS, targetIds } from './clip-targets';

const sameTrack = (left: Clip, right: Clip) =>
  isCompositingClip(left) && isCompositingClip(right) && left.trackId === right.trackId;

/**
 * Change the speed of a clip and of the linked media that covers the same part of the recording.
 * Distances between those clips scale with them, so picture and sound stay in sync.
 */
export function setPlaybackRate(
  composition: ClipComposition,
  clipId: string,
  playbackRate: number,
  linked = true,
): ClipComposition {
  if (!Number.isFinite(playbackRate) || playbackRate < MIN_PLAYBACK_RATE || playbackRate > MAX_PLAYBACK_RATE)
    throw new CompositionEngineError(`Playback rate must be between ${MIN_PLAYBACK_RATE}x and ${MAX_PLAYBACK_RATE}x.`);
  const next = forkComposition(composition);
  const source = byId(next, clipId);
  const ids = new Set(targetIds(next, clipId, linked));
  const targets = next.clips
    .filter(
      (clip) =>
        clip.id === clipId ||
        (ids.has(clip.id) &&
          (isVisualClip(clip) || isAudioClip(clip)) &&
          clip.timelineStartMs >= source.timelineStartMs - LINKED_EDGE_SLACK_MS &&
          clipEndMs(clip) <= clipEndMs(source) + LINKED_EDGE_SLACK_MS),
    )
    .sort((left, right) => left.timelineStartMs - right.timelineStartMs);
  const targetSet = new Set(targets.map((clip) => clip.id));
  const stationary = next.clips.filter((clip) => !targetSet.has(clip.id));
  const anchorMs = Math.min(...targets.map((clip) => clip.timelineStartMs));

  let room = Infinity;
  for (const clip of targets)
    for (const sibling of stationary)
      if (sameTrack(clip, sibling) && sibling.timelineStartMs >= clipEndMs(clip))
        room = Math.min(room, (sibling.timelineStartMs - anchorMs) / (clipEndMs(clip) - anchorMs));
  const desiredStretch = source.playbackRate / playbackRate;
  const stretch = Math.min(desiredStretch, Math.max(room, 1));
  const rate = stretch === desiredStretch ? playbackRate : source.playbackRate / stretch;

  const scaled = (timeMs: number) => anchorMs + Math.round((timeMs - anchorMs) * stretch);
  const changed = new Map<string, Clip>();
  for (const clip of targets) {
    let startMs = scaled(clip.timelineStartMs);
    let followingMs = Infinity;
    for (const sibling of next.clips) {
      if (sibling.id === clip.id || !sameTrack(clip, sibling)) continue;
      if (clipEndMs(sibling) <= clip.timelineStartMs)
        startMs = Math.max(startMs, clipEndMs(changed.get(sibling.id) ?? sibling));
      else
        followingMs = Math.min(
          followingMs,
          targetSet.has(sibling.id) ? scaled(sibling.timelineStartMs) : sibling.timelineStartMs,
        );
    }
    let durationMs = Math.max(MIN_CLIP_DURATION_MS, Math.round(clip.sourceDurationMs / rate));
    // Rounding both a start and a duration can place adjacent fragments one millisecond into each other.
    if (startMs + durationMs === followingMs + 1) durationMs -= 1;
    changed.set(clip.id, {
      ...clip,
      playbackRate: rate,
      timelineStartMs: startMs,
      timelineDurationMs: durationMs,
      transitions: normalizeClipTransitions(clip.transitions ?? EMPTY_CLIP_TRANSITIONS, durationMs, clip.kind),
    });
  }
  next.clips = next.clips.map((clip) => changed.get(clip.id) ?? clip);
  validateSceneEdit(next, composition);
  return next;
}
