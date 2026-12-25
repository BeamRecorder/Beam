import type { AudioBlock, TimeStretchOptions } from './time-stretch-types';

/** Each output segment replaces the previous one over this time. */
const HOP_SECONDS = 0.02;
/** How far a segment may move from its nominal time to join the previous one in phase. */
const SEARCH_SECONDS = 0.015;
/** The first search pass compares audio reduced to about this rate. */
const COARSE_SAMPLE_RATE = 6_000;
/** Containers round timestamps; only larger differences are real gaps or overlaps. */
const TIMESTAMP_TOLERANCE_SECONDS = 0.005;
const OUTPUT_BLOCK_SECONDS = 0.1;

/** Audio frames addressed by absolute index. Frames outside the stored range are silent. */
class FrameQueue {
  end = 0;
  private data: Float32Array;
  private offset = 0;

  constructor(capacity: number) {
    this.data = new Float32Array(capacity);
  }

  append(frames: Float32Array) {
    const used = this.end - this.offset;
    if (used + frames.length > this.data.length) {
      const grown = new Float32Array(Math.max(this.data.length * 2, used + frames.length));
      grown.set(this.data.subarray(0, used));
      this.data = grown;
    }
    this.data.set(frames, used);
    this.end += frames.length;
  }

  at(index: number) {
    return index < this.offset || index >= this.end ? 0 : this.data[index - this.offset]!;
  }

  slice(start: number, length: number) {
    const frames = new Float32Array(length);
    for (let index = 0; index < length; index += 1) frames[index] = this.at(start + index);
    return frames;
  }

  /** Moves the stored frames only when most of the buffer is unused, so the cost stays constant per frame. */
  discardBefore(index: number) {
    const unused = Math.min(index, this.end) - this.offset;
    if (unused < this.data.length / 2) return;
    this.data.copyWithin(0, unused, this.end - this.offset);
    this.offset += unused;
  }
}

/**
 * Changes audio duration without changing its pitch (WSOLA). The output is built from overlapping
 * segments of the original samples. Each segment is taken near its nominal source time, at the point
 * whose waveform best continues the previous segment. The first and last output frames are the first and
 * last source frames, so clips cut from one recording still join without a click.
 */
export class AudioTimeStretcher {
  private readonly rate: number;
  private readonly hop: number;
  private readonly search: number;
  private readonly coarse: number;
  private readonly fadeIn: Float32Array;
  private readonly input: FrameQueue[];
  private readonly output: FrameQueue[];
  private finished = false;
  private ended = false;
  /** Index of the latest segment, and the source frame at its centre. */
  private segment = 0;
  private position = 0;
  private outputRead = 0;

  constructor(channelCount: number, sampleRate: number, rate: number) {
    this.rate = rate;
    this.hop = Math.max(2, Math.round(sampleRate * HOP_SECONDS));
    this.search = Math.round(sampleRate * SEARCH_SECONDS);
    this.coarse = Math.max(1, Math.round(sampleRate / COARSE_SAMPLE_RATE));
    this.fadeIn = this.fade(this.hop);
    const queues = () => Array.from({ length: channelCount }, () => new FrameQueue(sampleRate));
    this.input = queues();
    this.output = queues();
  }

  get inputFrames() {
    return this.input[0]!.end;
  }

  get availableFrames() {
    return this.output[0]!.end - this.outputRead;
  }

  push(channels: readonly Float32Array[]) {
    this.input.forEach((queue, channel) => queue.append(channels[Math.min(channel, channels.length - 1)]!));
    this.process();
  }

  finish() {
    this.finished = true;
    this.process();
  }

  read(frames: number): Float32Array[] {
    const start = this.outputRead;
    this.outputRead += frames;
    return this.output.map((queue) => {
      const block = queue.slice(start, frames);
      queue.discardBefore(this.outputRead);
      return block;
    });
  }

  private fade(length: number) {
    return Float32Array.from({ length }, (_, index) => 0.5 - 0.5 * Math.cos((Math.PI * (index + 0.5)) / length));
  }

  private process() {
    while (!this.ended) {
      const outputFrames = Math.floor(this.inputFrames / this.rate + (this.finished ? 0.5 : 0));
      // The last segment depends on where the audio ends, so it waits until the end is known.
      const needed = (this.segment + (this.finished ? 2 : 3)) * this.hop;
      if (needed > outputFrames) {
        if (this.finished) this.writeEnding(outputFrames);
        return;
      }
      const nominal = Math.round((this.segment + 1) * this.hop * this.rate);
      if (!this.finished && this.inputFrames < nominal + this.search + this.hop) return;
      this.writeSegment(nominal, outputFrames);
    }
  }

  private writeSegment(nominal: number, outputFrames: number) {
    const remaining = outputFrames - (this.segment + 1) * this.hop;
    // The ending plays on from the last segment, so that segment must leave enough audio after it.
    const last = this.inputFrames - (remaining < this.hop * 2 ? remaining : this.hop);
    const highest = Math.min(nominal + this.search, last);
    const lowest = Math.max(this.hop, Math.min(nominal, highest) - this.search);
    const next = this.bestPosition(nominal, lowest, Math.max(lowest, highest));
    this.crossfade(next - this.hop, this.fadeIn);
    this.segment += 1;
    this.position = next;
    const oldest = Math.round((this.segment + 1) * this.hop * this.rate) - this.hop * 4;
    for (const queue of this.input) queue.discardBefore(Math.min(oldest, this.position));
  }

  /** Plays on from the last segment and fades into the final source frames. */
  private writeEnding(outputFrames: number) {
    const remaining = outputFrames - this.output[0]!.end;
    const fadeFrames = Math.min(this.hop, remaining);
    const lead = remaining - fadeFrames;
    this.output.forEach((queue, channel) => queue.append(this.input[channel]!.slice(this.position, lead)));
    this.position += lead;
    this.crossfade(this.inputFrames - fadeFrames, this.fade(fadeFrames));
    this.ended = true;
  }

  private crossfade(start: number, fadeIn: Float32Array) {
    this.output.forEach((queue, channel) => {
      const mixed = this.input[channel]!.slice(this.position, fadeIn.length);
      const next = this.input[channel]!.slice(start, fadeIn.length);
      for (let index = 0; index < mixed.length; index += 1)
        mixed[index]! += (next[index]! - mixed[index]!) * fadeIn[index]!;
      queue.append(mixed);
    });
  }

  private bestPosition(nominal: number, lowest: number, highest: number) {
    const start = Math.max(lowest, Math.min(highest, nominal));
    const near = this.closestMatch(start, lowest, highest, this.coarse);
    return this.closestMatch(near, Math.max(lowest, near - this.coarse), Math.min(highest, near + this.coarse), 1);
  }

  /**
   * Finds the position whose fade-in most resembles the audio that would follow the previous segment.
   * Positions are tried outwards from `center`, so equally good ones keep the timing closest.
   */
  private closestMatch(center: number, lowest: number, highest: number, step: number) {
    const length = Math.floor(this.hop / step);
    const steps = Math.ceil(Math.max(highest - center, center - lowest) / step);
    const expected = this.input.map((queue) => this.reduced(queue, this.position, length, step));
    const first = center - this.hop - steps * step;
    const candidates = this.input.map((queue) => this.reduced(queue, first, length + steps * 2, step));
    let expectedEnergy = 0;
    for (const frames of expected) for (const value of frames) expectedEnergy += value * value;
    let best = center;
    let bestScore = 0;
    if (expectedEnergy === 0) return best;
    for (let distance = 0; distance <= steps; distance += 1) {
      for (const offset of distance ? [-distance, distance] : [0]) {
        const position = center + offset * step;
        if (position < lowest || position > highest) continue;
        const score = this.similarity(expected, candidates, steps + offset) / Math.sqrt(expectedEnergy);
        if (score > bestScore + 1e-6) {
          bestScore = score;
          best = position;
        }
      }
    }
    return best;
  }

  private similarity(expected: readonly Float32Array[], candidates: readonly Float32Array[], offset: number) {
    let product = 0;
    let energy = 0;
    for (let channel = 0; channel < expected.length; channel += 1) {
      const left = expected[channel]!;
      const right = candidates[channel]!;
      for (let index = 0; index < left.length; index += 1) {
        const value = right[offset + index]!;
        product += left[index]! * value;
        energy += value * value;
      }
    }
    return energy > 0 ? product / Math.sqrt(energy) : 0;
  }

  private reduced(queue: FrameQueue, start: number, length: number, step: number) {
    const frames = new Float32Array(length);
    for (let index = 0; index < length; index += 1)
      for (let frame = 0; frame < step; frame += 1) frames[index]! += queue.at(start + index * step + frame);
    return frames;
  }
}

/** Plays decoded audio at another speed with its original pitch. The output plays at normal speed. */
export async function* stretchAudio(
  blocks: AsyncIterable<AudioBlock>,
  { rate, sourceStart, sourceEnd, outputStart }: TimeStretchOptions,
): AsyncGenerator<AudioBlock, void, undefined> {
  let stretcher: AudioTimeStretcher | null = null;
  let sampleRate = 0;
  let written = 0;
  const output = function* (source: AudioTimeStretcher, minimumFrames: number) {
    const blockFrames = Math.ceil(sampleRate * OUTPUT_BLOCK_SECONDS);
    while (source.availableFrames >= minimumFrames) {
      const frames = Math.min(blockFrames, source.availableFrames);
      const start = outputStart + written / sampleRate;
      written += frames;
      yield { start, end: outputStart + written / sampleRate, sampleRate, channels: source.read(frames) };
    }
  };
  for await (const block of blocks) {
    sampleRate ||= block.sampleRate;
    stretcher ??= new AudioTimeStretcher(block.channels.length, sampleRate, rate);
    const blockFrames = Math.ceil(sampleRate * OUTPUT_BLOCK_SECONDS);
    const totalFrames = Math.round((sourceEnd - sourceStart) * sampleRate);
    const start = Math.round((block.start - sourceStart) * sampleRate);
    const difference = start - stretcher.inputFrames;
    const isJoined = stretcher.inputFrames > 0 && Math.abs(difference) <= sampleRate * TIMESTAMP_TOLERANCE_SECONDS;
    for (let gap = isJoined ? 0 : Math.min(start, totalFrames) - stretcher.inputFrames; gap > 0; gap -= sampleRate) {
      stretcher.push([new Float32Array(Math.min(gap, sampleRate))]);
      yield* output(stretcher, blockFrames);
    }
    const from = isJoined ? 0 : Math.max(0, -difference);
    const to = Math.min(block.channels[0]!.length, from + totalFrames - stretcher.inputFrames);
    if (to > from) stretcher.push(block.channels.map((channel) => channel.subarray(from, to)));
    yield* output(stretcher, blockFrames);
    if (stretcher.inputFrames >= totalFrames) break;
  }
  if (!stretcher) return;
  stretcher.finish();
  yield* output(stretcher, 1);
}
