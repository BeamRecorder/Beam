import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioPlaybackScheduler } from '@beam/runtime/playback/audio-scheduler';
import { MediaInputError, type AudioClip, type ClipComposition } from '@beam/runtime/shared/index';
import type * as MediabunnyModule from 'mediabunny';
import type * as IndexModule from '@beam/runtime/shared/index';

const runtime = vi.hoisted(() => ({
  openMediaInput: vi.fn(),
  mediaSourceDescriptor: vi.fn(),
  buffersFactory: vi.fn(),
}));

vi.mock('mediabunny', async () => {
  const actual = await vi.importActual<typeof MediabunnyModule>('mediabunny');
  return {
    ...actual,
    AudioBufferSink: class AudioBufferSink {
      readonly buffers = vi.fn((start: number, end: number) => runtime.buffersFactory(start, end));

      constructor(track: unknown) {
        void track;
      }
    },
  };
});

vi.mock('@beam/runtime/shared/index', async () => {
  const actual = await vi.importActual<typeof IndexModule>('@beam/runtime/shared/index');
  return {
    ...actual,
    openMediaInput: runtime.openMediaInput,
    mediaSourceDescriptor: runtime.mediaSourceDescriptor,
  };
});

type FakeSource = {
  buffer: AudioBuffer | null;
  playbackRate: { value: number };
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
};

type FakeCompressor = {
  threshold: { value: number };
  knee: { value: number };
  ratio: { value: number };
  attack: { value: number };
  release: { value: number };
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
};

const audioBuffer = (channels: Float32Array[], sampleRate = 48_000) =>
  ({
    numberOfChannels: channels.length,
    length: channels[0]!.length,
    duration: channels[0]!.length / sampleRate,
    sampleRate,
    getChannelData: (channel: number) => channels[channel]!,
  }) as unknown as AudioBuffer;

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  state: AudioContextState = 'running';
  now = 0;
  readonly sampleRate = 48000;
  readonly destination = {} as AudioNode;
  readonly close = vi.fn(async () => undefined);
  readonly resume = vi.fn(async () => undefined);
  readonly gains: Array<{
    gain: {
      value: number;
      setTargetAtTime: ReturnType<typeof vi.fn>;
      setValueCurveAtTime: ReturnType<typeof vi.fn>;
      setValueAtTime: ReturnType<typeof vi.fn>;
      linearRampToValueAtTime: ReturnType<typeof vi.fn>;
    };
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];
  readonly compressors: FakeCompressor[] = [];
  readonly sources: FakeSource[] = [];

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  get currentTime() {
    return this.now;
  }

  createGain() {
    const gain = {
      gain: {
        value: 1,
        setTargetAtTime: vi.fn(),
        setValueCurveAtTime: vi.fn(),
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
    this.gains.push(gain);
    return gain as unknown as GainNode;
  }

  createDynamicsCompressor() {
    const compressor: FakeCompressor = {
      threshold: { value: 0 },
      knee: { value: 0 },
      ratio: { value: 1 },
      attack: { value: 0 },
      release: { value: 0 },
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
    this.compressors.push(compressor);
    return compressor as unknown as DynamicsCompressorNode;
  }

  createBuffer(channels: number, length: number, sampleRate: number) {
    return audioBuffer(
      Array.from({ length: channels }, () => new Float32Array(length)),
      sampleRate,
    );
  }

  createBufferSource() {
    const source: FakeSource = {
      buffer: null,
      playbackRate: { value: 1 },
      onended: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    this.sources.push(source);
    return source as unknown as AudioBufferSourceNode;
  }
}

const asset = (id = 'audio-1') => ({
  id,
  kind: 'audio' as const,
  name: id,
  fileName: `${id}.wav`,
  durationMs: 10_000,
  width: null,
  height: null,
  src: `https://cdn.example.test/${id}.wav`,
  origin: 'project' as const,
});

const clip = (id: string, overrides: Partial<AudioClip> = {}): AudioClip => ({
  id,
  kind: 'audio',
  name: id,
  assetId: 'audio-1',
  role: 'imported',
  timelineStartMs: 0,
  timelineDurationMs: 3_000,
  sourceInMs: 0,
  sourceDurationMs: 3_000,
  playbackRate: 1,
  enabled: true,
  order: 0,
  volume: 100,
  ...overrides,
});

const composition = (clips: AudioClip[] = [clip('clip-1')], assets = [asset()]): ClipComposition => ({
  schemaVersion: 6,
  keyboardCaptionSessions: [],
  assets,
  clips,
});

const iterator = (chunks: Array<{ timestamp: number; duration: number; buffer?: AudioBuffer }>) => {
  let index = 0;
  return {
    next: vi.fn(async () => {
      const value = chunks[index++];
      return value ? { done: false, value: { buffer: { id: index }, ...value } } : { done: true, value: undefined };
    }),
    return: vi.fn(async () => ({ done: true, value: undefined })),
    [Symbol.asyncIterator]() {
      return this;
    },
  };
};

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

const flushMicrotasks = async () => {
  for (let index = 0; index < 12; index += 1) await Promise.resolve();
};

const openedInput = (track: unknown = { canDecode: vi.fn(async () => true), getCodec: vi.fn(async () => 'aac') }) => ({
  descriptor: {
    assetId: 'audio-1',
    kind: 'audio' as const,
    url: 'https://cdn.example.test/audio-1.wav',
    label: 'audio-1',
  },
  input: { getPrimaryAudioTrack: vi.fn(async () => track) },
  dispose: vi.fn(),
});

beforeEach(() => {
  vi.useFakeTimers();
  FakeAudioContext.instances = [];
  vi.stubGlobal('AudioContext', FakeAudioContext);
  runtime.mediaSourceDescriptor.mockImplementation((value: { id: string; src: string; name: string }) => ({
    assetId: value.id,
    kind: 'audio',
    url: value.src,
    label: value.name,
  }));
  runtime.openMediaInput.mockImplementation(async () => openedInput());
  runtime.buffersFactory.mockImplementation(() => iterator([{ timestamp: 0, duration: 0.5 }]));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AudioPlaybackScheduler', () => {
  it.each([
    [true, true],
    [true, false],
    [false, true],
  ])('preserves fade automation when entry=%s and exit=%s', async (entry, exit) => {
    runtime.buffersFactory.mockImplementation(() => iterator([{ timestamp: 0, duration: 1 }]));
    const fade = { preset: { kind: 'fade' as const }, durationMs: 200 };
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(
      composition([
        clip('fade', {
          timelineDurationMs: 1000,
          sourceDurationMs: 1000,
          transitions: { entry: entry ? fade : null, exit: exit ? fade : null },
        }),
      ]),
    );
    await scheduler.play(0, 1);
    const context = FakeAudioContext.instances[0]!;
    const gain = context.gains[1]!.gain;
    expect(gain.setValueAtTime).toHaveBeenCalledWith(entry ? 0 : 1, 0);
    if (entry) expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, 0.2);
    if (exit) expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 1);
    context.sources[0]!.onended?.();
    expect(context.sources[0]!.disconnect).toHaveBeenCalledOnce();
    scheduler.dispose();
  });

  it('retains exact source timing when seeking into a fade and discards empty decoded intervals', async () => {
    runtime.buffersFactory.mockImplementation(() =>
      iterator([
        { timestamp: 0.5, duration: 0 },
        { timestamp: 0.5, duration: 0.4 },
        { timestamp: 1, duration: 0.1 },
      ]),
    );
    const fade = { preset: { kind: 'fade' as const }, durationMs: 200 };
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(
      composition([
        clip('fade', { timelineDurationMs: 1000, sourceDurationMs: 1000, transitions: { entry: fade, exit: fade } }),
      ]),
    );
    await scheduler.play(0.5, 1);
    const context = FakeAudioContext.instances[0]!;
    expect(context.sources).toHaveLength(1);
    expect(context.sources[0]!.start).toHaveBeenCalledWith(0, 0, 0.4);
    expect(context.gains[1]!.gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      expect.closeTo(0.5, 7),
      expect.closeTo(0.4, 7),
    );
    scheduler.dispose();
  });

  it.each(['track', 'decode'] as const)('disposes a superseded load waiting for %s metadata', async (stage) => {
    const ready = deferred<boolean>();
    const track = {
      canDecode: vi.fn(() => (stage === 'decode' ? ready.promise : Promise.resolve(true))),
      getCodec: vi.fn(async () => 'aac'),
    };
    const opened = openedInput(track);
    if (stage === 'track')
      opened.input.getPrimaryAudioTrack.mockImplementation(async () => {
        await ready.promise;
        return track;
      });
    runtime.openMediaInput.mockResolvedValueOnce(opened);
    const scheduler = new AudioPlaybackScheduler();
    const pending = scheduler.loadComposition(composition());
    await flushMicrotasks();
    scheduler.dispose();
    ready.resolve(true);
    await pending;
    expect(opened.dispose).toHaveBeenCalledOnce();
  });

  it('does not publish a stale decoded buffer after pause and rejects an older play intent', async () => {
    const ready = deferred<{ done: boolean; value: { timestamp: number; duration: number; buffer: object } }>();
    const chunks = {
      next: vi.fn(() => ready.promise),
      return: vi.fn(async () => ({ done: true, value: undefined })),
      [Symbol.asyncIterator]() {
        return this;
      },
    };
    runtime.buffersFactory.mockReturnValue(chunks);
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(composition());
    const pending = scheduler.play(0, 1);
    await flushMicrotasks();
    scheduler.pause(0.25);
    ready.resolve({ done: false, value: { timestamp: 0, duration: 0.5, buffer: {} } });
    await pending;
    expect(FakeAudioContext.instances[0]!.sources).toHaveLength(0);
    await scheduler.play(0, 0);
    expect(chunks.next).toHaveBeenCalledOnce();
    expect(scheduler.currentTime()).toBe(0.25);
    scheduler.dispose();
  });

  it('resumes a suspended context and preserves paused time with or without media', async () => {
    const scheduler = new AudioPlaybackScheduler();
    expect(scheduler.currentTime()).toBe(0);
    await scheduler.seek(0.5, 1, false);
    expect(scheduler.currentTime()).toBe(0.5);
    scheduler.setVolume(100);
    const context = FakeAudioContext.instances[0]!;
    context.state = 'suspended';
    await scheduler.play(0.5, 2);
    expect(context.resume).toHaveBeenCalledOnce();
    scheduler.pause();
    expect(scheduler.currentTime()).toBe(0.5);
    scheduler.dispose();
  });

  it('rejects asset topology changes on timing-only updates and reports non-Error input failures', async () => {
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(composition());
    expect(() => scheduler.updateComposition(composition([], []))).toThrow('Audio assets changed');
    expect(() =>
      scheduler.updateComposition(composition([clip('other', { assetId: 'other' })], [asset('other')])),
    ).toThrow('Audio assets changed');
    scheduler.dispose();
    runtime.openMediaInput.mockRejectedValueOnce('invalid input');
    expect(await new AudioPlaybackScheduler().loadComposition(composition())).toEqual([
      expect.objectContaining({ message: 'Audio playback failed.' }),
    ]);
  });

  it('reports asynchronous scheduling failures through the owning playback engine', async () => {
    const chunks = iterator([{ timestamp: 1.1, duration: 0.1 }]);
    chunks.next.mockRejectedValueOnce(new Error('decoder stopped'));
    runtime.buffersFactory.mockReturnValue(chunks);
    const failed = vi.fn();
    const scheduler = new AudioPlaybackScheduler(failed);
    // Keep the source unopened until the first timer pass, then fail that pass.
    await scheduler.loadComposition(composition([clip('future', { timelineStartMs: 1100 })]));
    await scheduler.play(0, 1);
    FakeAudioContext.instances[0]!.now = 0.2;
    vi.advanceTimersByTime(100);
    await flushMicrotasks();
    expect(failed).toHaveBeenCalledWith(expect.objectContaining({ message: 'decoder stopped' }));
    scheduler.dispose();
  });

  it.each([1, 1000])('does not open or read buffers for %s clips beyond the scheduling horizon', async (count) => {
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(
      composition(
        Array.from({ length: count }, (_, i) =>
          clip(`future-${i}`, {
            timelineStartMs: 60000 + i * 1000,
            timelineDurationMs: 1000,
            sourceDurationMs: 1000,
          }),
        ),
      ),
    );
    runtime.buffersFactory.mockClear();
    await scheduler.play(0, 1);
    expect(runtime.buffersFactory).not.toHaveBeenCalled();
    expect(FakeAudioContext.instances[0]!.sources).toHaveLength(0);

    FakeAudioContext.instances[0]!.now = 59;
    vi.advanceTimersByTime(100);
    await flushMicrotasks();
    expect(runtime.buffersFactory).toHaveBeenCalledTimes(1);
    expect(FakeAudioContext.instances[0]!.sources[0]!.start).toHaveBeenCalledWith(60, 0, 0.5);
    scheduler.dispose();
  });

  it('leaves future iterators unopened on pause and starts at the trimmed source when seeking into a gap', async () => {
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(
      composition([
        clip('future', {
          timelineStartMs: 60000,
          timelineDurationMs: 1000,
          sourceInMs: 2000,
          sourceDurationMs: 2000,
          playbackRate: 2,
        }),
      ]),
    );
    runtime.buffersFactory.mockClear();
    await scheduler.play(0, 1);
    scheduler.pause(0);
    expect(runtime.buffersFactory).not.toHaveBeenCalled();
    const buffer = audioBuffer([new Float32Array(48_000)]);
    runtime.buffersFactory.mockImplementation(() => iterator([{ timestamp: 3, duration: 1, buffer }]));
    await scheduler.seek(60.5, 3, true);
    expect(runtime.buffersFactory).toHaveBeenCalledWith(3, 4);
    const starts = FakeAudioContext.instances[0]!.sources.map((source) => source.start.mock.calls[0]!);
    expect(starts[0]).toEqual([0, 0, expect.closeTo(0.1, 6)]);
    const [when, , duration] = starts.at(-1) as [number, number, number];
    expect(when + duration).toBeCloseTo(0.5, 6);
    scheduler.dispose();
  });

  it('does not poll an exhausted audio iterator on subsequent scheduling passes', async () => {
    const chunks = iterator([{ timestamp: 0, duration: 0.5 }]);
    runtime.buffersFactory.mockReturnValue(chunks);
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(composition());
    await scheduler.play(0, 1);
    expect(chunks.next).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(100);
      await flushMicrotasks();
    }
    expect(chunks.next).toHaveBeenCalledTimes(2);
    scheduler.dispose();
  });

  it('starts with an unavailable context and zero scheduling counters', () => {
    const scheduler = new AudioPlaybackScheduler();

    expect(scheduler.performanceMetrics).toEqual({
      schedulePasses: 0,
      scheduledBuffers: 0,
      lateBuffers: 0,
      scheduleErrors: 0,
      maxLatenessMs: 0,
      contextState: 'unavailable',
    });

    scheduler.dispose();
  });

  it('prepares authored-hidden audio and samples its generic automation at the backend sample rate', async () => {
    const doc = composition([clip('clip-1', { enabled: false })]);
    doc.animations = {
      version: 1,
      tracks: [
        {
          id: 'enable',
          targetId: 'clip-1',
          property: 'enabled',
          interpolation: 'discrete',
          keyframes: [{ timeMs: 0, value: true }],
        },
        {
          id: 'volume',
          targetId: 'clip-1',
          property: 'volume',
          interpolation: 'number',
          keyframes: [
            { timeMs: 0, value: 0 },
            { timeMs: 1000, value: 100 },
          ],
        },
      ],
    };
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(doc);
    await scheduler.play(0, 1);
    await flushMicrotasks();
    const curve = FakeAudioContext.instances[0]!.gains[1]!.gain.setValueCurveAtTime.mock.calls[0]![0] as Float32Array;
    expect(curve.length).toBe(24001);
    expect(curve[0]).toBe(0);
    expect(curve[curve.length - 1]).toBeCloseTo(0.5);
    await scheduler.dispose();
  });
  it('decodes chunks sequentially and never schedules past the one-second horizon', async () => {
    const chunks = [
      { timestamp: 0, duration: 0.4 },
      { timestamp: 0.4, duration: 0.4 },
      { timestamp: 0.8, duration: 0.2 },
      { timestamp: 1.1, duration: 0.4 },
    ];
    runtime.buffersFactory.mockImplementation(() => iterator(chunks));
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(composition());
    await scheduler.play(0, 1);
    const context = FakeAudioContext.instances[0]!;
    expect(context.sources).toHaveLength(3);
    expect(context.sources.map((source) => source.start.mock.calls[0]![0])).toEqual([0, 0.4, 0.8]);

    context.now = 1;
    vi.advanceTimersByTime(100);
    await Promise.resolve();
    await Promise.resolve();
    expect(context.sources).toHaveLength(4);
    expect(context.sources[3]!.start.mock.calls[0]![0]).toBeCloseTo(1.1);
    expect(context.sources[3]!.start.mock.calls[0]![1]).toBe(0);
    expect(context.sources[3]!.start.mock.calls[0]![2]).toBeCloseTo(0.4);
    expect(scheduler.performanceMetrics).toMatchObject({
      schedulePasses: 2,
      scheduledBuffers: 4,
      lateBuffers: 0,
      scheduleErrors: 0,
      contextState: 'running',
    });
    scheduler.dispose();
  });

  it('records late buffers when a queued chunk misses its scheduled context time', async () => {
    runtime.buffersFactory.mockImplementation(() =>
      iterator([
        { timestamp: 0, duration: 0.1 },
        { timestamp: 1.1, duration: 0.1 },
      ]),
    );
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(composition());
    await scheduler.play(0, 1);

    const context = FakeAudioContext.instances[0]!;
    context.now = 2;
    vi.advanceTimersByTime(100);
    await flushMicrotasks();

    expect(scheduler.performanceMetrics.lateBuffers).toBe(1);
    expect(scheduler.performanceMetrics.maxLatenessMs).toBeCloseTo(900);
    scheduler.dispose();
  });

  it('counts scheduling errors from a timer pass and exposes the current context state', async () => {
    let nextCall = 0;
    const scheduleIterator = {
      next: vi.fn(async () => {
        nextCall += 1;
        if (nextCall === 1) return { done: false as const, value: { timestamp: 0, duration: 0.1, buffer: {} } };
        if (nextCall === 2) return { done: false as const, value: { timestamp: 1.1, duration: 0.1, buffer: {} } };
        throw new Error('audio iterator failed');
      }),
      return: vi.fn(async () => ({ done: true, value: undefined })),
      [Symbol.asyncIterator]() {
        return this;
      },
    };
    runtime.buffersFactory.mockImplementation(() => scheduleIterator);
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(composition());
    await scheduler.play(0, 1);

    const context = FakeAudioContext.instances[0]!;
    context.now = 0.2;
    context.state = 'suspended';
    vi.advanceTimersByTime(100);
    await flushMicrotasks();

    expect(scheduler.performanceMetrics).toMatchObject({ scheduleErrors: 1, contextState: 'suspended' });
    scheduler.dispose();
  });

  it('keeps audio decoders when only clip timing changes', async () => {
    const opened = openedInput();
    runtime.openMediaInput.mockResolvedValue(opened);
    const scheduler = new AudioPlaybackScheduler();
    const initial = composition();
    await scheduler.loadComposition(initial);
    runtime.openMediaInput.mockClear();

    const retimed = composition([clip('clip-1', { timelineStartMs: 500, timelineDurationMs: 2_000 })]);
    await scheduler.loadComposition(retimed);

    expect(runtime.openMediaInput).not.toHaveBeenCalled();
    expect(opened.dispose).not.toHaveBeenCalled();
    scheduler.dispose();
    expect(opened.dispose).toHaveBeenCalledOnce();
  });

  it('preloads disabled audio decoders and retimes enabled toggles without reopening them', async () => {
    const opened = openedInput();
    runtime.openMediaInput.mockResolvedValue(opened);
    const scheduler = new AudioPlaybackScheduler();
    const disabled = composition([clip('clip-1', { enabled: false })]);
    await scheduler.loadComposition(disabled);
    expect(runtime.openMediaInput).toHaveBeenCalledOnce();
    const updateComposition = vi.spyOn(scheduler, 'updateComposition');
    runtime.openMediaInput.mockClear();

    await scheduler.loadComposition(composition([clip('clip-1', { enabled: true })]));
    await scheduler.loadComposition(disabled);

    expect(runtime.openMediaInput).not.toHaveBeenCalled();
    expect(updateComposition).toHaveBeenCalledTimes(2);
    expect(opened.dispose).not.toHaveBeenCalled();
    scheduler.dispose();
    expect(opened.dispose).toHaveBeenCalledOnce();
  });

  it('keeps timer scheduling single-flight when a decoder is slower than the timer cadence', async () => {
    const delayed = deferred<{
      done: false;
      value: { timestamp: number; duration: number; buffer: { id: string } };
    }>();
    const chunks = [
      { timestamp: 0, duration: 0.4 },
      { timestamp: 0.4, duration: 0.4 },
      { timestamp: 0.8, duration: 0.2 },
      { timestamp: 1.1, duration: 0.1 },
    ];
    let nextCalls = 0;
    let inFlight = 0;
    let maximumInFlight = 0;
    let delayedResultReleased = false;
    const scheduleIterator = {
      next: vi.fn(() => {
        const call = nextCalls++;
        const track = <T>(promise: Promise<T>) => {
          inFlight += 1;
          maximumInFlight = Math.max(maximumInFlight, inFlight);
          return promise.finally(() => {
            inFlight -= 1;
          });
        };
        if (call < chunks.length) {
          const chunk = chunks[call]!;
          return track(Promise.resolve({ done: false as const, value: { ...chunk, buffer: { id: String(call) } } }));
        }
        if (!delayedResultReleased) return track(delayed.promise);
        return track(Promise.resolve({ done: true as const, value: undefined }));
      }),
      [Symbol.asyncIterator]() {
        return this;
      },
    };
    runtime.buffersFactory.mockImplementation(() => scheduleIterator);

    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(composition());
    await scheduler.play(0, 1);

    const context = FakeAudioContext.instances[0]!;
    context.now = 1;
    vi.advanceTimersByTime(100);
    await flushMicrotasks();
    vi.advanceTimersByTime(100);
    await flushMicrotasks();

    expect(maximumInFlight).toBe(1);

    delayedResultReleased = true;
    delayed.resolve({
      done: false,
      value: { timestamp: 1.2, duration: 0.1, buffer: { id: 'delayed' } },
    });
    await flushMicrotasks();

    const startsAtDelayedChunk = context.sources.filter((source) => {
      const startTime = source.start.mock.calls[0]?.[0];
      return typeof startTime === 'number' && Math.abs(startTime - 1.2) < 0.0001;
    });
    expect(startsAtDelayedChunk).toHaveLength(1);
    scheduler.dispose();
  });

  it('applies source trims, timeline offsets, clip volume, and master volume', async () => {
    runtime.buffersFactory.mockImplementation(() => iterator([{ timestamp: 1.5, duration: 1 }]));
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(
      composition([
        clip('trimmed', {
          timelineStartMs: 2_000,
          sourceInMs: 1_000,
          sourceDurationMs: 2_000,
          timelineDurationMs: 2_000,
          volume: 150,
        }),
      ]),
    );
    await scheduler.play(3, 1);
    const context = FakeAudioContext.instances[0]!;
    expect(context.sources[0]!.start).toHaveBeenCalledWith(0, 0.5, 0.5);
    expect(context.gains[1]!.gain.value).toBe(1.5);
    scheduler.setVolume(125);
    expect(context.gains[0]!.gain.setTargetAtTime).toHaveBeenCalledWith(1, 0, 0.004);
    scheduler.dispose();
  });

  it.each([0.5, 2])('plays a clip at %s× speed with its original pitch', async (rate) => {
    const frequency = 440;
    const source = Float32Array.from({ length: 96_000 }, (_, frame) =>
      Math.sin((2 * Math.PI * frequency * frame) / 48_000),
    );
    const chunks = Array.from({ length: 100 }, (_, index) => ({
      timestamp: 1 + index * 0.02,
      duration: 0.02,
      buffer: audioBuffer([source.subarray(index * 960, (index + 1) * 960)]),
    }));
    runtime.buffersFactory.mockImplementation(() => iterator(chunks));
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(
      composition([
        clip('fast', {
          timelineStartMs: 250,
          sourceInMs: 1_000,
          sourceDurationMs: 2_000,
          timelineDurationMs: 2_000 / rate,
          playbackRate: rate,
        }),
      ]),
    );
    await scheduler.play(0, 1);
    const { sources } = FakeAudioContext.instances[0]!;
    let time = 0.25;
    const played: number[] = [];
    for (const { buffer, playbackRate, start } of sources) {
      expect(playbackRate.value).toBe(1);
      const [when, offset, duration] = start.mock.calls[0] as [number, number, number];
      expect(when).toBeCloseTo(time, 6);
      expect(offset).toBeCloseTo(0, 6);
      time = when + duration;
      played.push(...buffer!.getChannelData(0));
    }
    expect(time).toBeGreaterThan(1);
    expect(time).toBeLessThanOrEqual(0.25 + 2 / rate + 1e-6);
    const crossings = played.filter((value, index) => index > 0 && value >= 0 && played[index - 1]! < 0).length;
    expect((crossings / played.length) * 48_000).toBeCloseTo(frequency, -1);
    scheduler.dispose();
  });

  it('routes monitoring through the configured limiter and disconnects it on dispose', async () => {
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(composition());
    await scheduler.play(0, 1);

    const context = FakeAudioContext.instances[0]!;
    const masterGain = context.gains[0]!;
    const limiter = context.compressors[0]!;
    expect(context.compressors).toHaveLength(1);
    expect(limiter.threshold.value).toBe(-1);
    expect(limiter.knee.value).toBe(0);
    expect(limiter.ratio.value).toBe(20);
    expect(limiter.attack.value).toBe(0.003);
    expect(limiter.release.value).toBe(0.1);
    expect(masterGain.connect).toHaveBeenCalledWith(limiter);
    expect(limiter.connect).toHaveBeenCalledWith(context.destination);

    scheduler.dispose();
    expect(masterGain.disconnect).toHaveBeenCalledOnce();
    expect(limiter.disconnect).toHaveBeenCalledOnce();
  });

  it('handles overlapping clips and waits through gaps until they enter the scheduling window', async () => {
    runtime.buffersFactory.mockImplementation(() => iterator([{ timestamp: 0, duration: 1 }]));
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(
      composition([
        clip('first', { timelineDurationMs: 1_000 }),
        clip('overlap', { timelineStartMs: 500, timelineDurationMs: 1_000 }),
        clip('gap', { timelineStartMs: 2_000, timelineDurationMs: 1_000 }),
      ]),
    );
    await scheduler.play(0, 1);
    const context = FakeAudioContext.instances[0]!;
    expect(context.sources.map((source) => source.start.mock.calls[0]![0])).toEqual([0, 0.5]);
    context.now = 1;
    vi.advanceTimersByTime(100);
    await Promise.resolve();
    await Promise.resolve();
    expect(context.sources.map((source) => source.start.mock.calls[0]![0])).toEqual([0, 0.5, 2]);
    scheduler.dispose();
  });

  it('pauses and seeks by stopping nodes, and disposes decoders, graph, and context', async () => {
    const opened = openedInput();
    runtime.openMediaInput.mockResolvedValue(opened);
    const firstIterator = iterator([{ timestamp: 0, duration: 0.5 }]);
    const secondIterator = iterator([{ timestamp: 0.4, duration: 0.5 }]);
    runtime.buffersFactory.mockReturnValueOnce(firstIterator).mockReturnValueOnce(secondIterator);
    const scheduler = new AudioPlaybackScheduler();
    await scheduler.loadComposition(composition());
    await scheduler.play(0, 1);
    const context = FakeAudioContext.instances[0]!;
    const firstSource = context.sources[0]!;
    scheduler.pause(0.4);
    expect(firstSource.stop).toHaveBeenCalledOnce();
    expect(firstSource.disconnect).toHaveBeenCalled();
    expect(firstIterator.return).toHaveBeenCalledOnce();
    await scheduler.seek(0.4, 2, true);
    expect(context.sources).toHaveLength(2);
    scheduler.dispose();
    expect(secondIterator.return).toHaveBeenCalledOnce();
    expect(opened.dispose).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
    expect(context.gains[0]!.disconnect).toHaveBeenCalled();
  });

  it('reports missing assets, missing tracks, and unsupported codecs with cleanup', async () => {
    const missing = new AudioPlaybackScheduler();
    await expect(missing.loadComposition(composition([clip('missing', { assetId: 'absent' })]))).resolves.toEqual([
      expect.objectContaining({ kind: 'missing', sourceId: 'absent' }),
    ]);

    const noTrackOpened = openedInput(null);
    runtime.openMediaInput.mockResolvedValueOnce(noTrackOpened);
    const noTrack = new AudioPlaybackScheduler();
    await expect(noTrack.loadComposition(composition())).resolves.toEqual([
      expect.objectContaining({ kind: 'missing-track', track: 'audio', sourceId: 'audio-1' }),
    ]);
    expect(noTrackOpened.dispose).toHaveBeenCalledOnce();

    const unsupportedTrack = { canDecode: vi.fn(async () => false), getCodec: vi.fn(async () => 'ac-3') };
    const unsupportedOpened = openedInput(unsupportedTrack);
    runtime.openMediaInput.mockResolvedValueOnce(unsupportedOpened);
    const unsupported = new AudioPlaybackScheduler();
    await expect(unsupported.loadComposition(composition())).resolves.toEqual([
      expect.objectContaining({ kind: 'unsupported-codec', codec: 'ac-3', track: 'audio' }),
    ]);
    expect(unsupportedOpened.dispose).toHaveBeenCalledOnce();

    runtime.openMediaInput.mockRejectedValueOnce(
      new MediaInputError({ kind: 'invalid-container', sourceId: 'audio-1', message: 'bad input' }),
    );
    const invalid = new AudioPlaybackScheduler();
    await expect(invalid.loadComposition(composition())).resolves.toEqual([
      expect.objectContaining({ kind: 'invalid-container' }),
    ]);
  });

  it('disposes an obsolete concurrent load without overwriting the current decoder', async () => {
    const firstOpen = deferred<ReturnType<typeof openedInput>>();
    const firstOpened = openedInput();
    const secondOpened = openedInput();
    const secondOpen = deferred<ReturnType<typeof openedInput>>();
    runtime.openMediaInput
      .mockReset()
      .mockImplementationOnce(() => firstOpen.promise)
      .mockImplementationOnce(() => secondOpen.promise);
    const scheduler = new AudioPlaybackScheduler();

    const firstLoad = scheduler.loadComposition(composition());
    await flushMicrotasks();
    const secondLoad = scheduler.loadComposition(composition([clip('replacement')]));
    await flushMicrotasks();

    secondOpen.resolve(secondOpened);
    await secondLoad;
    firstOpen.resolve(firstOpened);
    await firstLoad;

    expect(firstOpened.dispose).toHaveBeenCalledOnce();
    expect(secondOpened.dispose).not.toHaveBeenCalled();
    scheduler.dispose();
    expect(secondOpened.dispose).toHaveBeenCalledOnce();
  });

  it('disposes an input that resolves after the scheduler is disposed', async () => {
    const open = deferred<ReturnType<typeof openedInput>>();
    const opened = openedInput();
    runtime.openMediaInput.mockReset().mockImplementationOnce(() => open.promise);
    const scheduler = new AudioPlaybackScheduler();

    const pendingLoad = scheduler.loadComposition(composition());
    await flushMicrotasks();
    scheduler.dispose();

    open.resolve(opened);
    await pendingLoad;

    expect(opened.dispose).toHaveBeenCalledOnce();
  });

  it('skips an audio asset with an empty source while loading valid audio', async () => {
    runtime.openMediaInput.mockClear();
    const invalidAsset = { ...asset('missing-audio'), src: '' };
    runtime.mediaSourceDescriptor.mockImplementation((value: { id: string; src: string; name: string }) => {
      if (!value.src) {
        throw new MediaInputError({
          kind: 'missing',
          sourceId: value.id,
          message: 'The media asset is unavailable.',
        });
      }
      return { assetId: value.id, kind: 'audio', url: value.src, label: value.name };
    });
    const scheduler = new AudioPlaybackScheduler();
    const value = composition([clip('valid'), clip('skipped', { assetId: 'missing-audio' })], [asset(), invalidAsset]);

    await expect(scheduler.loadComposition(value)).resolves.toEqual([
      expect.objectContaining({ kind: 'missing', sourceId: 'missing-audio' }),
    ]);
    expect(runtime.openMediaInput).toHaveBeenCalledTimes(1);
    await scheduler.play(0, 1);
    expect(FakeAudioContext.instances[0]!.sources).toHaveLength(1);
    scheduler.dispose();
  });
});
