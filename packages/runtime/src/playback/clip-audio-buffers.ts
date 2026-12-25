import type { AudioBufferSink, WrappedAudioBuffer } from 'mediabunny';
import type { AudioClip } from '@beam/engine/shared/composition-types';
import { stretchAudio } from '@beam/engine/shared/time-stretch';
import type { AudioBlock, TimeStretchOptions } from '@beam/engine/shared/time-stretch-types';

async function* audioBlocks(buffers: AsyncIterable<WrappedAudioBuffer>): AsyncGenerator<AudioBlock> {
  for await (const { buffer, timestamp, duration } of buffers)
    yield {
      start: timestamp,
      end: timestamp + duration,
      sampleRate: buffer.sampleRate,
      channels: Array.from({ length: buffer.numberOfChannels }, (_, channel) => buffer.getChannelData(channel)),
    };
}

async function* stretchedBuffers(
  blocks: AsyncIterable<AudioBlock>,
  options: TimeStretchOptions,
  context: BaseAudioContext,
): AsyncGenerator<WrappedAudioBuffer> {
  for await (const { start, end, sampleRate, channels } of stretchAudio(blocks, options)) {
    const buffer = context.createBuffer(channels.length, channels[0]!.length, sampleRate);
    channels.forEach((frames, channel) => buffer.getChannelData(channel).set(frames));
    yield { buffer, timestamp: start, duration: end - start };
  }
}

/**
 * Decodes a clip from `sourceStart`. The buffers always play at normal speed: a clip at another speed is
 * stretched to its timeline duration with its original pitch. Timestamps count timeline seconds from the
 * clip's source in-point.
 */
export function clipAudioBuffers(
  clip: AudioClip,
  sink: AudioBufferSink,
  sourceStart: number,
  context: BaseAudioContext,
): AsyncIterator<WrappedAudioBuffer> {
  const rate = clip.playbackRate;
  const clipSourceStart = clip.sourceInMs / 1_000;
  const sourceEnd = (clip.sourceInMs + clip.sourceDurationMs) / 1_000;
  const buffers = sink.buffers(sourceStart, sourceEnd);
  if (rate === 1) return buffers[Symbol.asyncIterator]();
  const outputStart = clipSourceStart + (sourceStart - clipSourceStart) / rate;
  return stretchedBuffers(audioBlocks(buffers), { rate, sourceStart, sourceEnd, outputStart }, context);
}
