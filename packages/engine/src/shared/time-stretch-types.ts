/** Decoded audio with one array per channel. Times are seconds. */
export interface AudioBlock {
  start: number;
  end: number;
  sampleRate: number;
  channels: Float32Array[];
}

export interface TimeStretchOptions {
  /** Source seconds played per output second. */
  rate: number;
  /** Source range to play. Audio outside it is ignored. */
  sourceStart: number;
  sourceEnd: number;
  /** Time given to the first output frame. */
  outputStart: number;
}
