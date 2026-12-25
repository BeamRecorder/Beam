import { describe, expect, it, vi } from 'vitest';
import type { AudioClip } from '@beam/engine/shared/composition-types';
import type { InputAudioTrack } from 'mediabunny';
import { createProgressiveAudioMixer, stereoSample } from '@beam/encoder/audio/pcm-mixer';
import { audioTransitionGainAt } from '@beam/engine/shared/clip-transitions';
import { AUDIO_LIMITER_THRESHOLD_DB } from '@beam/engine/shared/audio-limiter';

const limiterThresholdGain = 10 ** (AUDIO_LIMITER_THRESHOLD_DB / 20);

const runtime = vi.hoisted(() => {
  class TestAudioSample {
    static readonly created: TestAudioSample[] = [];
    readonly data: AllowSharedBufferSource;
    readonly format: string;
    readonly numberOfChannels: number;
    readonly sampleRate: number;
    readonly timestamp: number;
    readonly numberOfFrames: number;
    readonly duration: number;
    readonly close = vi.fn();

    constructor(init: {
      data: AllowSharedBufferSource;
      format: string;
      numberOfChannels: number;
      sampleRate: number;
      timestamp: number;
    }) {
      this.data = init.data;
      this.format = init.format;
      this.numberOfChannels = init.numberOfChannels;
      this.sampleRate = init.sampleRate;
      this.timestamp = init.timestamp;
      this.numberOfFrames = (init.data as Float32Array).length / init.numberOfChannels;
      this.duration = this.numberOfFrames / init.sampleRate;
      TestAudioSample.created.push(this);
    }
  }

  class TestAudioSampleSink {
    private readonly track: { samples: (...args: unknown[]) => AsyncIterable<unknown> };

    constructor(track: { samples: (...args: unknown[]) => AsyncIterable<unknown> }) {
      this.track = track;
    }

    samples(...args: unknown[]) {
      return this.track.samples(...args);
    }
  }

  return { TestAudioSample, TestAudioSampleSink };
});

vi.mock('mediabunny', () => ({
  AudioSample: runtime.TestAudioSample,
  AudioSampleSink: runtime.TestAudioSampleSink,
}));

type InputSample = {
  numberOfChannels: number;
  numberOfFrames: number;
  sampleRate: number;
  timestamp: number;
  duration: number;
  copyTo: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
};

const inputSample = (channels: readonly number[][], sampleRate: number, timestamp = 0): InputSample => {
  const numberOfFrames = channels[0]?.length ?? 0;
  return {
    numberOfChannels: channels.length,
    numberOfFrames,
    sampleRate,
    timestamp,
    duration: numberOfFrames / sampleRate,
    copyTo: vi.fn((destination: Float32Array, options: { planeIndex: number }) => {
      destination.set(Float32Array.from(channels[options.planeIndex] ?? []));
    }),
    close: vi.fn(),
  };
};

const iterator = (samples: readonly InputSample[]) => {
  let index = 0;
  return {
    next: vi.fn(async () => {
      const sample = samples[index++];
      return sample ? { done: false as const, value: sample } : { done: true as const, value: undefined };
    }),
    return: vi.fn(async () => ({ done: true as const, value: undefined })),
    [Symbol.asyncIterator]() {
      return this;
    },
  };
};

const track = (...samples: InputSample[]) => {
  const source = iterator(samples);
  return {
    samples: vi.fn(() => source),
  } as unknown as InputAudioTrack & { samples: ReturnType<typeof vi.fn> };
};

const clip = (id: string, assetId: string, overrides: Partial<AudioClip> = {}): AudioClip => ({
  id,
  kind: 'audio',
  name: id,
  assetId,
  role: 'imported',
  timelineStartMs: 0,
  timelineDurationMs: 1,
  sourceInMs: 0,
  sourceDurationMs: 1,
  playbackRate: 1,
  enabled: true,
  order: 0,
  volume: 100,
  ...overrides,
});

const outputValues = (sample: InstanceType<typeof runtime.TestAudioSample>) => {
  const data = sample.data as Float32Array;
  if (sample.format !== 'f32-planar') return Array.from(data);
  const values: number[] = [];
  for (let frame = 0; frame < sample.numberOfFrames; frame += 1) {
    for (let channel = 0; channel < sample.numberOfChannels; channel += 1)
      values.push(data[channel * sample.numberOfFrames + frame]!);
  }
  return values;
};

describe('progressive PCM export mixer', () => {
  it('resolves the linear audio envelope at clip boundaries and without transitions', () => {
    const plain = clip('plain', 'asset', { timelineDurationMs: 1_000, sourceDurationMs: 1_000 });
    expect(audioTransitionGainAt(plain, -1)).toBe(0);
    expect(audioTransitionGainAt(plain, 0)).toBe(1);
    expect(audioTransitionGainAt(plain, 1_000)).toBe(1);
    expect(audioTransitionGainAt(plain, 1_001)).toBe(0);

    const transitioned = clip('transitioned', 'asset', {
      timelineDurationMs: 2_000,
      sourceDurationMs: 2_000,
      transitions: {
        entry: { preset: { kind: 'fade' }, durationMs: 500 },
        exit: { preset: { kind: 'fade' }, durationMs: 500 },
      },
    });
    expect(audioTransitionGainAt(transitioned, 0)).toBe(0);
    expect(audioTransitionGainAt(transitioned, 250)).toBeCloseTo(0.5);
    expect(audioTransitionGainAt(transitioned, 500)).toBe(1);
    expect(audioTransitionGainAt(transitioned, 1_500)).toBe(1);
    expect(audioTransitionGainAt(transitioned, 1_750)).toBeCloseTo(0.5);
    expect(audioTransitionGainAt(transitioned, 2_000)).toBe(0);
  });

  it('keeps the same fade envelope across PCM block boundaries', async () => {
    const sample = inputSample([new Array(96_000).fill(1)], 48_000);
    const value = clip('faded', 'asset', {
      timelineDurationMs: 2_000,
      sourceDurationMs: 2_000,
      transitions: {
        entry: { preset: { kind: 'fade' }, durationMs: 750 },
        exit: { preset: { kind: 'fade' }, durationMs: 750 },
      },
    });
    const mixer = createProgressiveAudioMixer([value], new Map([['asset', track(sample)]]), 2);

    const first = await mixer.mixBlock(0, new AbortController().signal);
    const second = await mixer.mixBlock(1, new AbortController().signal);
    const firstValues = (first as unknown as { data: Float32Array }).data;
    const secondValues = (second as unknown as { data: Float32Array }).data;
    expect(firstValues[0]).toBe(0);
    expect(firstValues[18_000]).toBeCloseTo(0.5);
    expect(secondValues[0]).toBeCloseTo(limiterThresholdGain, 6);
    expect(secondValues[30_000]).toBeCloseTo(0.5);
    expect(secondValues[47_999]).toBeCloseTo(1 / 36_000, 4);
    await mixer.dispose();
  });

  it('maps mono, stereo, quad, and 5.1 layouts to stereo', () => {
    expect(stereoSample([Float32Array.of(0.25)], 0)).toEqual([0.25, 0.25]);
    expect(stereoSample([Float32Array.of(0.25), Float32Array.of(-0.5)], 0)).toEqual([0.25, -0.5]);
    expect(
      stereoSample([Float32Array.of(1), Float32Array.of(-1), Float32Array.of(0.5), Float32Array.of(-0.5)], 0),
    ).toEqual([0.75, -0.75]);

    const center = Math.SQRT1_2;
    expect(
      stereoSample(
        [
          Float32Array.of(0.2),
          Float32Array.of(0.4),
          Float32Array.of(0.5),
          Float32Array.of(0.9),
          Float32Array.of(0.1),
          Float32Array.of(-0.3),
        ],
        0,
      ),
    ).toEqual([expect.closeTo(0.2 + center * 0.6, 8), expect.closeTo(0.4 + center * 0.2, 8)]);
  });

  it('applies source trim, timeline placement, volume, and leaves gaps silent', async () => {
    const sample = inputSample([new Array(48).fill(0.5)], 48_000, 0.001);
    const source = track(sample);
    const mixer = createProgressiveAudioMixer(
      [
        clip('trimmed', 'asset', {
          timelineStartMs: 0,
          timelineDurationMs: 1,
          sourceInMs: 1,
          sourceDurationMs: 1,
          volume: 50,
        }),
      ],
      new Map([['asset', source]]),
      0.002,
    );

    const result = await mixer.mixBlock(0, new AbortController().signal);
    expect((result as unknown as InstanceType<typeof runtime.TestAudioSample>).format).toBe('f32-planar');
    const values = outputValues(result as unknown as InstanceType<typeof runtime.TestAudioSample>);
    expect(values.slice(0, 4)).toEqual([0.25, 0.25, 0.25, 0.25]);
    expect(values).toHaveLength(192);
    expect(values.slice(96).every((value) => value === 0)).toBe(true);
    expect(source.samples).toHaveBeenCalledWith(0.001, 0.002, { skipLiveWait: true });
    expect(sample.close).toHaveBeenCalledOnce();
  });

  it('keeps timeline trims and placements correct when a clip crosses an audio block boundary', async () => {
    const sample = inputSample([new Array(96_000).fill(0.4)], 48_000);
    const source = track(sample);
    const mixer = createProgressiveAudioMixer(
      [
        clip('cross-boundary', 'asset', {
          timelineStartMs: 750,
          timelineDurationMs: 500,
          sourceInMs: 250,
          sourceDurationMs: 500,
        }),
      ],
      new Map([['asset', source]]),
      2,
    );

    const firstBlock = await mixer.mixBlock(0, new AbortController().signal);
    const secondBlock = await mixer.mixBlock(1, new AbortController().signal);
    const firstValues = outputValues(firstBlock as unknown as InstanceType<typeof runtime.TestAudioSample>);
    const secondValues = outputValues(secondBlock as unknown as InstanceType<typeof runtime.TestAudioSample>);

    expect(firstValues.slice(0, 36_000 * 2).every((value) => value === 0)).toBe(true);
    expect(firstValues.slice(36_000 * 2).every((value) => Math.abs(value - 0.4) < 1e-6)).toBe(true);
    expect(secondValues.slice(0, 12_000 * 2).every((value) => Math.abs(value - 0.4) < 1e-6)).toBe(true);
    expect(secondValues.slice(12_000 * 2).every((value) => value === 0)).toBe(true);
    expect(sample.close).toHaveBeenCalledOnce();
    expect(source.samples).toHaveBeenCalledOnce();
  });

  it('continues progressive decoding across blocks without reopening the track', async () => {
    const sample = inputSample([new Array(72_000).fill(0.25)], 48_000);
    const source = track(sample);
    const mixer = createProgressiveAudioMixer(
      [clip('long', 'asset', { timelineDurationMs: 1_500, sourceDurationMs: 1_500 })],
      new Map([['asset', source]]),
      1.5,
    );

    const firstBlock = await mixer.mixBlock(0, new AbortController().signal);
    const secondBlock = await mixer.mixBlock(1, new AbortController().signal);

    expect((firstBlock as unknown as InstanceType<typeof runtime.TestAudioSample>).numberOfFrames).toBe(48_000);
    expect((secondBlock as unknown as InstanceType<typeof runtime.TestAudioSample>).numberOfFrames).toBe(24_000);
    expect(
      outputValues(firstBlock as unknown as InstanceType<typeof runtime.TestAudioSample>).every(
        (value) => value === 0.25,
      ),
    ).toBe(true);
    expect(
      outputValues(secondBlock as unknown as InstanceType<typeof runtime.TestAudioSample>).every(
        (value) => value === 0.25,
      ),
    ).toBe(true);
    expect(source.samples).toHaveBeenCalledOnce();
    expect(sample.close).toHaveBeenCalledOnce();
  });

  it('finalizes every source iterator after a successful mix', async () => {
    const firstIterator = iterator([inputSample([[0.25]], 48_000)]);
    const secondIterator = iterator([inputSample([[0.5]], 48_000)]);
    const first = { samples: vi.fn(() => firstIterator) } as unknown as InputAudioTrack;
    const second = { samples: vi.fn(() => secondIterator) } as unknown as InputAudioTrack;
    const mixer = createProgressiveAudioMixer(
      [clip('first', 'first'), clip('second', 'second')],
      new Map([
        ['first', first],
        ['second', second],
      ]),
      1 / 48_000,
    );

    await mixer.mixBlock(0, new AbortController().signal);
    mixer.dispose();

    expect(firstIterator.return).toHaveBeenCalledOnce();
    expect(secondIterator.return).toHaveBeenCalledOnce();
  });

  it('finalizes every source iterator when cancellation interrupts decoding', async () => {
    const sample = inputSample([[0.5]], 48_000);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const sourceIterator = {
      next: vi.fn(async () => {
        await pending;
        return { done: false as const, value: sample };
      }),
      return: vi.fn(async () => ({ done: true as const, value: undefined })),
      [Symbol.asyncIterator]() {
        return this;
      },
    };
    const source = { samples: vi.fn(() => sourceIterator) } as unknown as InputAudioTrack;
    const controller = new AbortController();
    const mixer = createProgressiveAudioMixer([clip('cancel', 'asset')], new Map([['asset', source]]), 1 / 48_000);
    const running = mixer.mixBlock(0, controller.signal);

    controller.abort();
    release();

    await expect(running).rejects.toMatchObject({ name: 'AbortError' });
    expect(sourceIterator.return).toHaveBeenCalledOnce();
    expect(sample.close).toHaveBeenCalledOnce();
  });

  it('resamples with linear interpolation', async () => {
    const sample = inputSample([[0, 0.5, 0]], 24_000, 0);
    const mixer = createProgressiveAudioMixer(
      [clip('slow-rate', 'asset', { timelineDurationMs: 0.125, sourceDurationMs: 0.125 })],
      new Map([['asset', track(sample)]]),
      0.000125,
    );

    const result = await mixer.mixBlock(0, new AbortController().signal);
    const values = outputValues(result as unknown as InstanceType<typeof runtime.TestAudioSample>);
    [0, 0, 0.25, 0.25, 0.5, 0.5, 0.25, 0.25, 0, 0].forEach((value, index) =>
      expect(values[index]).toBeCloseTo(value, 6),
    );
  });

  it.each([0.25, 0.5, 1.5, 2, 4])('exports a clip at %s× speed with its original pitch', async (rate) => {
    const sampleRate = 44_100;
    const frequency = 330;
    const seconds = 2;
    const source = Array.from(
      { length: seconds * sampleRate },
      (_, frame) => 0.5 * Math.sin((2 * Math.PI * frequency * frame) / sampleRate),
    );
    const samples = Array.from({ length: Math.ceil(source.length / 1_024) }, (_, index) =>
      inputSample([source.slice(index * 1_024, (index + 1) * 1_024)], sampleRate, (index * 1_024) / sampleRate),
    );
    const duration = seconds / rate;
    const mixer = createProgressiveAudioMixer(
      [
        clip('speed', 'asset', {
          playbackRate: rate,
          timelineDurationMs: duration * 1_000,
          sourceDurationMs: seconds * 1_000,
        }),
      ],
      new Map([['asset', track(...samples)]]),
      duration,
    );

    const left: number[] = [];
    for (let index = 0; index < mixer.blockCount; index += 1) {
      const result = await mixer.mixBlock(index, new AbortController().signal);
      outputValues(result as unknown as InstanceType<typeof runtime.TestAudioSample>).forEach((value, position) => {
        if (position % 2 === 0) left.push(value);
      });
    }
    expect(left).toHaveLength(Math.ceil(duration * 48_000));
    const crossings = left.filter((value, index) => index > 0 && value >= 0 && left[index - 1]! < 0).length;
    expect(Math.abs(crossings / duration - frequency)).toBeLessThan(frequency * 0.02);
    const loudness = Math.sqrt(left.reduce((sum, value) => sum + value * value, 0) / left.length);
    expect(loudness).toBeCloseTo(0.5 * Math.SQRT1_2, 2);
    for (const sample of samples) expect(sample.close.mock.calls.length).toBeLessThanOrEqual(1);
    await mixer.dispose();
  });

  it('closes a decoded sample and aborts when cancellation happens during decoding', async () => {
    const sample = inputSample([[0.5]], 48_000);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const source = {
      samples: vi.fn(() => ({
        async next() {
          await pending;
          return { done: false as const, value: sample };
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      })),
    } as unknown as InputAudioTrack;
    const controller = new AbortController();
    const mixer = createProgressiveAudioMixer([clip('cancel', 'asset')], new Map([['asset', source]]), 1 / 48_000);
    const running = mixer.mixBlock(0, controller.signal);

    controller.abort();
    release();

    await expect(running).rejects.toMatchObject({ name: 'AbortError' });
    expect(sample.close).toHaveBeenCalledOnce();
  });

  it('mixes overlaps, applies per-clip volume, and limits the final stereo samples to -1 dB', async () => {
    const first = inputSample([[0.75]], 48_000);
    const second = inputSample([[0.75]], 48_000);
    const mixer = createProgressiveAudioMixer(
      [clip('first', 'first'), clip('second', 'second', { volume: 50 })],
      new Map([
        ['first', track(first)],
        ['second', track(second)],
      ]),
      1 / 48_000,
    );

    const result = await mixer.mixBlock(0, new AbortController().signal);
    const values = outputValues(result as unknown as InstanceType<typeof runtime.TestAudioSample>);
    expect(values[0]).toBeCloseTo(limiterThresholdGain, 6);
    expect(values[1]).toBeCloseTo(limiterThresholdGain, 6);
    expect(Math.max(...values.map((value) => Math.abs(value)))).toBeCloseTo(limiterThresholdGain, 6);
    expect(first.close).toHaveBeenCalledOnce();
    expect(second.close).toHaveBeenCalledOnce();
  });

  it.each([
    {
      name: 'mono',
      channels: [[0.25]],
      expected: [0.25, 0.25],
    },
    {
      name: 'stereo',
      channels: [[0.25], [-0.5]],
      expected: [0.25, -0.5],
    },
    {
      name: '5.1',
      channels: [[0.2], [0.4], [0.5], [0.9], [0.1], [-0.3]],
      expected: [0.2 + Math.SQRT1_2 * 0.6, 0.4 + Math.SQRT1_2 * 0.2],
    },
  ])('mixes $name channel layouts into the exported stereo stream', async ({ channels, expected }) => {
    const mixer = createProgressiveAudioMixer(
      [clip('layout', 'asset')],
      new Map([['asset', track(inputSample(channels, 48_000))]]),
      1 / 48_000,
    );

    const result = await mixer.mixBlock(0, new AbortController().signal);
    const values = outputValues(result as unknown as InstanceType<typeof runtime.TestAudioSample>);
    expected.forEach((value, index) => expect(values[index]).toBeCloseTo(value, 6));
  });
});
