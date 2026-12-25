import { describe, expect, it } from 'vitest';
import {
  createComposition,
  holdClipAtPlayhead,
  linkClips,
  moveClip,
  setPlaybackRate,
  splitClip,
  trimClip,
  unlinkClips,
} from './clip-engine';
import { executeCompositionCommand } from './composition-commands';
import { recordingLinkedClipIds } from '../composition/recording-media-links';
import { splitRecordingClip } from '../composition/recording-split';
import { shiftTimelineSelection } from '../composition/timeline-edit-operations';
import { prepareClipTrimPreview } from '../composition/clip-trim-preview';
import { createDefaultClipAppearance } from '../shared/composition-defaults';
import {
  clipEndMs,
  type AudioClip,
  type Clip,
  type ClipComposition,
  type VisualClip,
} from '../shared/composition-types';

const asset = (id: string, kind: 'video' | 'audio', durationMs: number) => ({
  id: `${id}-asset`,
  kind,
  name: id,
  fileName: null,
  durationMs,
  width: null,
  height: null,
  src: id,
  origin: 'session' as const,
  sessionId: 'session',
});
const timing = (startMs: number, durationMs: number) => ({
  timelineStartMs: startMs,
  timelineDurationMs: durationMs,
  sourceInMs: 0,
  sourceDurationMs: durationMs,
  playbackRate: 1,
  transitions: { entry: null, exit: null },
  enabled: true,
});
const visual = (kind: 'screen' | 'webcam', startMs: number, durationMs: number, patch = {}): VisualClip => ({
  id: kind,
  kind,
  name: kind,
  assetId: `${kind}-asset`,
  trackId: `${kind}-track`,
  order: kind === 'webcam' ? 0 : 1,
  ...timing(startMs, durationMs),
  transform: { x: 0, y: 0, width: 1, height: 1 },
  appearance: createDefaultClipAppearance(kind),
  isMirrored: false,
  isMirroredY: false,
  ...patch,
});
const sound = (role: 'system' | 'microphone', durationMs: number, patch = {}): AudioClip => ({
  id: role,
  kind: 'audio',
  name: role,
  assetId: `${role}-asset`,
  role,
  volume: 100,
  order: role === 'system' ? 2 : 3,
  ...timing(0, durationMs),
  recordingClipId: 'screen',
  ...patch,
});

/** Devices start and stop separately: the camera is 1 ms late, the microphone ends 72 ms early. */
const recording = () =>
  createComposition(
    [
      asset('screen', 'video', 60_000),
      asset('webcam', 'video', 59_990),
      asset('system', 'audio', 60_000),
      asset('microphone', 'audio', 59_928),
    ],
    [
      visual('webcam', 1, 59_990, { recordingClipId: 'screen' }),
      visual('screen', 0, 60_000, { groupId: 'recording' }),
      sound('system', 60_000, { groupId: 'recording' }),
      sound('microphone', 59_928),
    ],
  );
const clip = (composition: ClipComposition, id: string) => composition.clips.find((entry) => entry.id === id)!;
const range = (entry: Clip) => [entry.timelineStartMs, clipEndMs(entry)];
const ranges = (composition: ClipComposition, asset: string) =>
  composition.clips
    .filter((entry) => 'assetId' in entry && entry.assetId === `${asset}-asset`)
    .sort((left, right) => left.timelineStartMs - right.timelineStartMs)
    .map(range);
const linkedAssets = (composition: ClipComposition, id: string) =>
  recordingLinkedClipIds(composition, [id])
    .map((entry) => clip(composition, entry).name)
    .sort();

describe('editing linked recordings', () => {
  it.each(['webcam', 'microphone', 'screen', 'system'])('cuts every linked track when %s is cut', (id) => {
    const next = splitClip(recording(), id, 20_000);

    expect(ranges(next, 'screen')).toEqual([
      [0, 20_000],
      [20_000, 60_000],
    ]);
    expect(ranges(next, 'webcam')).toEqual([
      [1, 20_000],
      [20_000, 59_991],
    ]);
    expect(ranges(next, 'system')).toEqual([
      [0, 20_000],
      [20_000, 60_000],
    ]);
    expect(ranges(next, 'microphone')).toEqual([
      [0, 20_000],
      [20_000, 59_928],
    ]);
    const right = next.clips.find((entry) => entry.name === 'webcam' && entry.timelineStartMs === 20_000)!;
    expect(right.sourceInMs).toBe(19_999);
    expect(linkedAssets(next, id)).toEqual(['microphone', 'screen', 'system', 'webcam']);
    expect(linkedAssets(next, right.id)).toEqual(['microphone', 'screen', 'system', 'webcam']);
    expect(recordingLinkedClipIds(next, [right.id])).not.toContain(id);
  });

  it('cuts one clip alone and keeps both halves linked', () => {
    const next = splitClip(recording(), 'microphone', 20_000, undefined, false);

    expect(ranges(next, 'microphone')).toEqual([
      [0, 20_000],
      [20_000, 59_928],
    ]);
    for (const other of ['screen', 'webcam', 'system']) expect(ranges(next, other)).toHaveLength(1);
    expect(recordingLinkedClipIds(next, ['screen'])).toHaveLength(5);
  });

  it('keeps the halves of a screen linked when only the screen is cut', () => {
    const base = recording();
    const loose = createComposition(
      base.assets,
      base.clips.map((entry) => ({ ...entry, groupId: undefined })),
    );
    const next = splitClip(loose, 'screen', 20_000, undefined, false);
    expect(recordingLinkedClipIds(next, ['microphone'])).toHaveLength(5);
  });

  it('gives a clip that lies entirely on one side of the cut to that side', () => {
    const shorter = trimClip(recording(), 'webcam', 'end', 10_000, false);
    const next = splitClip(shorter, 'microphone', 30_000);

    expect(ranges(next, 'webcam')).toEqual([[1, 10_000]]);
    expect(linkedAssets(next, 'webcam')).toEqual(['microphone', 'screen', 'system', 'webcam']);
    const right = next.clips.find((entry) => entry.timelineStartMs === 30_000)!;
    expect(linkedAssets(next, right.id)).toEqual(['microphone', 'screen', 'system']);
  });

  it('separates the sides when the screen clip is only on the right', () => {
    const late = trimClip(recording(), 'screen', 'start', 40_000, false);
    const next = splitClip(late, 'microphone', 20_000);

    expect(linkedAssets(next, 'microphone')).toEqual(['microphone', 'system', 'webcam']);
    expect(linkedAssets(next, 'screen')).toEqual(['microphone', 'screen', 'system', 'webcam']);
  });

  it('never leaves a fragment shorter than a clip may be', () => {
    const next = splitClip(recording(), 'screen', 59_900);
    expect(ranges(next, 'microphone')).toEqual([[0, 59_928]]);
    expect(ranges(next, 'screen')).toEqual([
      [0, 59_900],
      [59_900, 60_000],
    ]);
  });

  it.each(['webcam', 'microphone', 'screen'])('trims and restores linked edges from %s', (id) => {
    const trimmed = trimClip(trimClip(recording(), id, 'start', 5_000), id, 'end', 30_000);
    for (const name of ['screen', 'webcam', 'system', 'microphone'])
      expect(range(clip(trimmed, name))).toEqual([5_000, 30_000]);
    expect(clip(trimmed, 'webcam').sourceInMs).toBe(4_999);

    const restored = trimClip(trimClip(trimmed, id, 'start', 1), id, 'end', 59_928);
    for (const name of ['screen', 'webcam', 'system', 'microphone'])
      expect(range(clip(restored, name))).toEqual([1, 59_928]);
  });

  it('stops each track at the end of its own media instead of blocking the trim', () => {
    const trimmed = trimClip(recording(), 'screen', 'end', 30_000);
    const restored = trimClip(trimmed, 'screen', 'end', 60_000);
    expect(range(clip(restored, 'screen'))).toEqual([0, 60_000]);
    expect(range(clip(restored, 'microphone'))).toEqual([0, 59_928]);
    expect(range(clip(restored, 'webcam'))).toEqual([1, 59_991]);
  });

  it('trims one clip alone, and later linked trims leave the longer clips intact', () => {
    const alone = trimClip(recording(), 'webcam', 'end', 10_000, false);
    expect(range(clip(alone, 'webcam'))).toEqual([1, 10_000]);
    expect(range(clip(alone, 'microphone'))).toEqual([0, 59_928]);

    const shorter = trimClip(alone, 'webcam', 'end', 8_000);
    expect(range(clip(shorter, 'microphone'))).toEqual([0, 59_928]);
    expect(range(clip(shorter, 'screen'))).toEqual([0, 60_000]);
  });

  it.each(['start', 'end'] as const)('previews a linked %s trim exactly as it is committed', (edge) => {
    const base = recording();
    const preview = prepareClipTrimPreview(base, 'microphone', edge);
    for (const target of [15_000, 45_000]) {
      const committed = trimClip(base, 'microphone', edge, target);
      for (const entry of preview(target).clips) expect(entry).toEqual(clip(committed, entry.id));
    }
  });

  it.each(['webcam', 'microphone', 'screen'])('changes the speed of every linked track from %s', (id) => {
    const next = setPlaybackRate(recording(), id, 2);
    expect(next.clips.map((entry) => entry.playbackRate)).toEqual([2, 2, 2, 2]);
    expect(range(clip(next, 'screen'))).toEqual([0, 30_000]);
    expect(range(clip(next, 'webcam'))).toEqual([1, 29_996]);
    expect(range(clip(next, 'microphone'))).toEqual([0, 29_964]);
  });

  it('changes the speed of one clip alone', () => {
    const next = setPlaybackRate(recording(), 'microphone', 1.5, false);
    expect(clip(next, 'microphone')).toMatchObject({ playbackRate: 1.5, timelineDurationMs: 39_952 });
    for (const name of ['screen', 'webcam', 'system']) expect(clip(next, name).playbackRate).toBe(1);
  });

  it('keeps separately cut fragments in place and adjacent when the sound they belong to speeds up', () => {
    let base = recording();
    for (const time of [10_001, 20_003, 30_005]) {
      const part = base.clips.find(
        (entry) => entry.name === 'webcam' && entry.timelineStartMs < time && clipEndMs(entry) > time,
      )!;
      base = splitClip(base, part.id, time, undefined, false);
    }
    for (const rate of [0.35, 0.7, 1.35, 3]) {
      const next = setPlaybackRate(base, 'microphone', rate);
      const parts = ranges(next, 'webcam');
      expect(parts).toHaveLength(4);
      for (let index = 1; index < parts.length; index += 1) {
        expect(Math.abs(parts[index]![0]! - parts[index - 1]![1]!)).toBeLessThanOrEqual(1);
        expect(Math.abs(parts[index]![0]! - [10_001, 20_003, 30_005][index - 1]! / rate)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('does not stretch a long sound when one short linked fragment changes speed', () => {
    const cut = splitClip(recording(), 'webcam', 20_000, undefined, false);
    const next = setPlaybackRate(cut, 'webcam', 2);
    expect(clip(next, 'webcam').playbackRate).toBe(2);
    expect(clip(next, 'microphone').playbackRate).toBe(1);
  });

  it('holds a frame on every linked track', () => {
    const next = holdClipAtPlayhead(recording(), 'webcam', 20_000);
    expect(ranges(next, 'microphone')).toEqual([
      [0, 20_000],
      [21_000, 60_928],
    ]);
    expect(ranges(next, 'webcam')).toEqual([
      [1, 20_000],
      [20_000, 21_000],
      [21_000, 60_991],
    ]);
    const alone = holdClipAtPlayhead(recording(), 'webcam', 20_000, undefined, false);
    expect(ranges(alone, 'microphone')).toEqual([[0, 59_928]]);
    expect(ranges(alone, 'webcam')).toHaveLength(3);
  });

  it('moves linked clips together or one alone', () => {
    const selection = { clipIds: ['microphone'], zoomIds: [] };
    const together = shiftTimelineSelection({ composition: recording(), zoomElements: [], selection, deltaMs: 500 });
    expect(together.composition.clips.map((entry) => entry.timelineStartMs)).toEqual([501, 500, 500, 500]);
    const alone = shiftTimelineSelection({
      composition: recording(),
      zoomElements: [],
      selection,
      deltaMs: 500,
      linked: false,
    });
    expect(alone.composition.clips.map((entry) => entry.timelineStartMs)).toEqual([1, 0, 0, 500]);
    expect(clip(moveClip(recording(), 'microphone', 500, false), 'screen').timelineStartMs).toBe(0);
  });

  it('refuses a linked cut while one of the tracks is locked', () => {
    const base = recording();
    const locked = createComposition(
      base.assets,
      base.clips.map((entry) => (entry.id === 'microphone' ? { ...entry, locked: true } : entry)),
    );
    expect(splitRecordingClip(locked, [], 'webcam', 20_000).composition).toBe(locked);
    expect(splitRecordingClip(locked, [], 'webcam', 20_000, undefined, false).composition).not.toBe(locked);
  });
});

describe('linking and unlinking clips', () => {
  it('unlinks every track, links two of them, and edits those two together', () => {
    const separate = unlinkClips(recording(), ['screen', 'webcam', 'system', 'microphone']);
    for (const entry of separate.clips) expect(recordingLinkedClipIds(separate, [entry.id])).toEqual([entry.id]);

    const pair = linkClips(separate, ['webcam', 'microphone']);
    expect(linkedAssets(pair, 'webcam')).toEqual(['microphone', 'webcam']);
    const cut = splitClip(setPlaybackRate(pair, 'webcam', 2), 'webcam', 10_000);
    expect(ranges(cut, 'webcam')).toEqual([
      [1, 10_000],
      [10_000, 29_996],
    ]);
    expect(ranges(cut, 'microphone')).toEqual([
      [0, 10_000],
      [10_000, 29_964],
    ]);
    expect(ranges(cut, 'screen')).toEqual([[0, 60_000]]);
    expect(ranges(cut, 'system')).toEqual([[0, 60_000]]);
  });

  it('keeps the remaining tracks linked when the screen leaves', () => {
    const next = unlinkClips(recording(), ['screen']);
    expect(linkedAssets(next, 'screen')).toEqual(['screen']);
    expect(linkedAssets(next, 'webcam')).toEqual(['microphone', 'system', 'webcam']);
  });

  it('adds a clip to an existing link and restores its recorded screen', () => {
    const next = linkClips(unlinkClips(recording(), ['webcam']), ['webcam', 'microphone']);
    expect(linkedAssets(next, 'webcam')).toEqual(['microphone', 'screen', 'system', 'webcam']);
    expect(clip(next, 'webcam').recordingClipId).toBe('screen');
  });

  it('rejects a link with fewer than two clips or an unknown clip', () => {
    expect(() => linkClips(recording(), ['webcam', 'webcam'])).toThrow('At least two clips');
    expect(() => linkClips(recording(), ['webcam', 'missing'])).toThrow('Unknown clip');
    expect(() => unlinkClips(recording(), ['missing'])).toThrow('Unknown clip');
  });

  it('exposes linking and single-clip edits as commands', () => {
    const run = (document: ClipComposition, type: string, payload: unknown) =>
      executeCompositionCommand(document, { type, payload });
    const separate = run(recording(), 'clip.unlink', { clipIds: ['microphone'] });
    expect(linkedAssets(separate, 'microphone')).toEqual(['microphone']);
    const linked = run(separate, 'clip.link', { clipIds: ['microphone', 'webcam'] });
    expect(linkedAssets(linked, 'microphone')).toHaveLength(4);
    const alone = run(linked, 'clip.rate', { clipId: 'microphone', rate: 2, linked: false });
    expect(alone.clips.map((entry) => entry.playbackRate).sort()).toEqual([1, 1, 1, 2]);
    expect(run(linked, 'clip.trim', { clipId: 'webcam', edge: 'end', timeMs: 9_000 }).clips.map(clipEndMs)).toEqual([
      9_000, 9_000, 9_000, 9_000,
    ]);
    expect(() => run(linked, 'clip.link', { clipIds: [] })).toThrow('Command requires clipIds.');
    expect(() => run(linked, 'clip.split', { clipId: 'webcam', timeMs: 5_000, linked: 'no' })).toThrow('linked');
  });
});
