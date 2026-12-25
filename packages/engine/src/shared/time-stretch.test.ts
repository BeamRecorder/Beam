import { describe, expect, it } from 'vitest';
import { AudioTimeStretcher, stretchAudio } from './time-stretch';
import type { AudioBlock } from './time-stretch-types';

const SAMPLE_RATE = 48_000;
const tone = (frequency: number, seconds: number, sampleRate = SAMPLE_RATE, amplitude = 0.5) =>
  Float32Array.from(
    { length: Math.round(seconds * sampleRate) },
    (_, frame) => amplitude * Math.sin((2 * Math.PI * frequency * frame) / sampleRate),
  );
/** A voice-like sound: a 140 Hz pulse with falling harmonics. */
const voice = (seconds: number) => {
  const output = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  for (let harmonic = 1; harmonic <= 20; harmonic += 1)
    tone(140 * harmonic, seconds, SAMPLE_RATE, 0.25 / harmonic).forEach((value, frame) => (output[frame]! += value));
  return output;
};
/** Amplitude of one frequency, measured over the whole signal. */
const level = (signal: Float32Array, frequency: number, sampleRate = SAMPLE_RATE) => {
  let sine = 0;
  let cosine = 0;
  signal.forEach((value, frame) => {
    const angle = (2 * Math.PI * frequency * frame) / sampleRate;
    const window = 1 - Math.cos((2 * Math.PI * frame) / signal.length);
    sine += value * Math.sin(angle) * window;
    cosine += value * Math.cos(angle) * window;
  });
  return (2 * Math.hypot(sine, cosine)) / signal.length;
};
const rms = (signal: Float32Array) => Math.sqrt(signal.reduce((sum, value) => sum + value * value, 0) / signal.length);
const stretch = (channels: Float32Array[], rate: number, chunk = Infinity, sampleRate = SAMPLE_RATE) => {
  const stretcher = new AudioTimeStretcher(channels.length, sampleRate, rate);
  const length = channels[0]!.length;
  for (let start = 0; start < length; start += chunk)
    stretcher.push(channels.map((channel) => channel.subarray(start, Math.min(length, start + chunk))));
  stretcher.finish();
  return stretcher.read(stretcher.availableFrames);
};
const largestStep = (signal: Float32Array) =>
  signal.reduce((largest, value, frame) => (frame ? Math.max(largest, Math.abs(value - signal[frame - 1]!)) : 0), 0);
const collect = async (blocks: AudioBlock[], options: Parameters<typeof stretchAudio>[1]) => {
  const source = async function* () {
    yield* blocks;
  };
  const output: AudioBlock[] = [];
  for await (const block of stretchAudio(source(), options)) output.push(block);
  return output;
};
const joined = (blocks: AudioBlock[], channel = 0) =>
  Float32Array.from(blocks.flatMap((block) => [...block.channels[channel]!]));

describe('AudioTimeStretcher', () => {
  it.each([0.25, 0.5, 0.75, 1.1, 1.25, 1.5, 2, 3, 4])('keeps pitch and loudness at %s× speed', (rate) => {
    for (const frequency of [90, 440, 1_000, 5_000]) {
      const source = tone(frequency, 1.2);
      const [output] = stretch([source], rate);
      expect(output!.length).toBe(Math.round(source.length / rate));
      expect(level(output!, frequency)).toBeGreaterThan(0.47);
      expect(level(output!, frequency)).toBeLessThan(0.51);
      expect(level(output!, frequency * rate)).toBeLessThan(0.02);
    }
  });

  it.each([0.5, 1.5, 2])('keeps the harmonics of a voice at %s× speed', (rate) => {
    const source = voice(1.5);
    const [output] = stretch([source], rate);
    for (const harmonic of [1, 2, 3, 5, 8, 13])
      expect(level(output!, 140 * harmonic) / level(source, 140 * harmonic)).toBeCloseTo(1, 1);
    expect(rms(output!) / rms(source)).toBeCloseTo(1, 1);
    expect(largestStep(output!)).toBeLessThan(largestStep(source) * 1.1);
  });

  it('returns the original samples at normal speed', () => {
    const source = voice(0.5);
    const [output] = stretch([source], 1);
    expect(output!.length).toBe(source.length);
    expect(output!.every((value, frame) => Math.abs(value - source[frame]!) < 1e-6)).toBe(true);
  });

  it.each([0.5, 1.7, 3])('gives the same result at %s× however the audio arrives', (rate) => {
    const source = voice(0.8);
    const whole = stretch([source], rate)[0]!;
    for (const chunk of [441, 1_024, 7_000]) expect(stretch([source], rate, chunk)[0]).toEqual(whole);
  });

  it.each([0.25, 0.6, 1.5, 3.3])('starts and ends on the original samples at %s× so cuts join cleanly', (rate) => {
    const source = voice(1);
    const [output] = stretch([source], rate);
    expect(output![0]).toBeCloseTo(source[0]!, 4);
    expect(output!.at(-1)).toBeCloseTo(source.at(-1)!, 3);

    const half = Math.round(source.length / 2) + 77;
    const cut = [source.subarray(0, half), source.subarray(half)].map((part) => stretch([part], rate)[0]!);
    expect(Math.abs(cut[0]!.at(-1)! - cut[1]![0]!)).toBeLessThanOrEqual(largestStep(source) + 1e-3);
  });

  it('keeps stereo channels in phase', () => {
    const left = tone(300, 1);
    const right = left.map((value) => -value * 0.5);
    const [leftOutput, rightOutput] = stretch([left, right], 1.5);
    expect(leftOutput!.every((value, frame) => Math.abs(rightOutput![frame]! + value * 0.5) < 1e-6)).toBe(true);
    expect(level(leftOutput!, 300)).toBeGreaterThan(0.47);
  });

  it('keeps events within 20 ms of their time', () => {
    for (const rate of [0.5, 2]) {
      const source = new Float32Array(SAMPLE_RATE * 2);
      source.set(tone(700, 0.05), SAMPLE_RATE);
      const [output] = stretch([source], rate);
      const first = output!.findIndex((value) => Math.abs(value) > 0.1);
      expect(Math.abs(first / SAMPLE_RATE - 1 / rate)).toBeLessThan(0.02);
    }
  });

  it('handles silence, very short and empty audio', () => {
    expect(stretch([new Float32Array(9_600)], 2)[0]).toEqual(new Float32Array(4_800));
    for (const frames of [0, 1, 50, 1_500, 2_500])
      for (const rate of [0.25, 3]) {
        const [output] = stretch([tone(200, 1).subarray(0, frames)], rate);
        expect(output!.length).toBe(Math.round(frames / rate));
        expect(output!.every((value) => Math.abs(value) <= 0.51)).toBe(true);
      }
  });
});

describe('stretchAudio', () => {
  const split = (channels: Float32Array[], frames: number, startSeconds = 0, jitter = 0) => {
    const blocks: AudioBlock[] = [];
    for (let start = 0; start < channels[0]!.length; start += frames) {
      const parts = channels.map((channel) => channel.subarray(start, start + frames));
      const time = startSeconds + start / SAMPLE_RATE + (blocks.length % 2 ? jitter : 0);
      blocks.push({
        start: time,
        end: time + parts[0]!.length / SAMPLE_RATE,
        sampleRate: SAMPLE_RATE,
        channels: parts,
      });
    }
    return blocks;
  };

  it('plays only the requested source range, in adjoining blocks', async () => {
    const source = voice(3);
    const output = await collect(split([source], 1_024), { rate: 2, sourceStart: 1, sourceEnd: 2.5, outputStart: 10 });
    expect(output[0]!.start).toBe(10);
    expect(output.at(-1)!.end).toBeCloseTo(10.75, 6);
    for (let index = 1; index < output.length; index += 1) expect(output[index]!.start).toBe(output[index - 1]!.end);
    expect(joined(output)).toEqual(stretch([source.slice(48_000, 120_000)], 2)[0]);
  });

  it('ignores rounded timestamps but keeps real gaps', async () => {
    const source = voice(1);
    const options = { rate: 1.5, sourceStart: 0, sourceEnd: 1, outputStart: 0 };
    const exact = joined(await collect(split([source], 960), options));
    expect(joined(await collect(split([source], 960, 0, 0.0005), options))).toEqual(exact);

    const blocks = split([source], 960);
    const gap = [...blocks.slice(0, 20), ...blocks.slice(30)];
    const output = joined(await collect(gap, options));
    expect(output.length).toBe(32_000);
    const silent = output.subarray(Math.round((0.45 / 1.5) * SAMPLE_RATE), Math.round((0.55 / 1.5) * SAMPLE_RATE));
    expect(rms(silent)).toBeLessThan(0.01);
  });

  it('waits silently for audio that starts late and stops where the source stops', async () => {
    const blocks = split([tone(500, 0.5)], 1_000, 0.5);
    const output = await collect(blocks, { rate: 2, sourceStart: 0, sourceEnd: 4, outputStart: 0 });
    const signal = joined(output);
    expect(signal.length).toBe(24_000);
    expect(rms(signal.subarray(0, 10_500))).toBe(0);
    expect(rms(signal.subarray(13_000))).toBeGreaterThan(0.3);
  });

  it('stops reading the source when the output is no longer needed', async () => {
    let closed = false;
    const source = async function* () {
      try {
        for (;;) yield* split([tone(440, 1)], 48_000);
      } finally {
        closed = true;
      }
    };
    const output = stretchAudio(source(), { rate: 2, sourceStart: 0, sourceEnd: 100, outputStart: 0 });
    expect((await output.next()).done).toBe(false);
    await output.return();
    expect(closed).toBe(true);
  });
});
