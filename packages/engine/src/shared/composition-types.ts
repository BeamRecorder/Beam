import type { CameraFramingPreset, CameraLayoutPreset } from '@beam/engine/shared/camera-layout-types';
import type { CaptionHighlightStyle } from '@beam/engine/shared/caption-highlight-types';
import type { CaptionShapeStyle } from '@beam/engine/shared/caption-shape-types';
import type { ColorFill, PhoneFrameFill } from '@beam/engine/shared/color-fill-types';
import type { ColorLayerStyle } from '@beam/engine/shared/color-layer-style-types';
import type { ShapeLayerStyle } from '@beam/engine/shared/shape-layer-types';
import type { AudioAnalysis, AudioNormalization } from '@beam/engine/shared/audio-normalization-types';
import type { SceneGraph, CompositionAnimations } from '../scene/scene-types';
import type { AnimatedFrameSettings } from './animated-frame-types';
import type { HtmlComposition } from '../html/html-types';
import type { ScreenCursorSettings } from '../capture/cursor-presentation';
import type { GpuTransitionPreset } from './transition-types';

export const COMPOSITION_SCHEMA_VERSION = 14 as const;
export const SCREEN_CLIP_ID = 'screen';

export type MediaKind = 'video' | 'image' | 'audio';
export type BlurEffectShape = 'rectangle' | 'square' | 'circle';
export type BlurEffectMode = 'blur' | 'frosted' | 'pixelated' | 'opaque' | 'highlight';
export type ClipKind = 'screen' | 'video' | 'image' | 'webcam' | 'color' | 'shape' | 'blur' | 'audio' | 'caption';
export type AudioRole = 'system' | 'microphone' | 'voiceover' | 'imported';

export type TransitionPreset =
  | { kind: 'fade' }
  | { kind: 'slide'; direction: 'left' | 'right' | 'up' | 'down' }
  | { kind: 'zoom'; direction: 'in' | 'out' }
  | { kind: 'blur' }
  | GpuTransitionPreset;

export interface ClipTransition {
  preset: TransitionPreset;
  durationMs: number;
  /** Visual easing exponent. Omitted projects use the shared default. */
  easingPower?: number;
}

export interface ClipTransitions {
  entry: ClipTransition | null;
  exit: ClipTransition | null;
}

/** Global visual transitions applied to the fully composited output frame. */
export type CanvasTransitions = ClipTransitions;

export interface NormalizedTransform {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A rectangle in the source media, expressed as fractions of its dimensions. */
export interface NormalizedCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CaptionWord {
  text: string;
  startMs: number;
  endMs: number;
}

export interface CaptionSentence {
  id: string;
  text: string;
  startMs: number;
  endMs: number;
  words: CaptionWord[];
}

export interface CaptionStyle {
  fontFamily: string;
  fontAssetId?: string;
  fontWeight: 400 | 800;
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'line-through' | 'underline' | 'underline line-through';
  textAlign: 'left' | 'center' | 'right';
  lineHeight: number;
  letterSpacing: number;
  color: string;
  fontSize: number;
  wrap: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowDistance?: number;
  shadowDirection?: 'all' | 'bottom' | 'bottom-right' | 'top-left';
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  shape: CaptionShapeStyle;
  outlineColor: string;
  outlineWidth: number;
  extrusionDepth: number;
  placement: 'top' | 'center' | 'bottom';
  wordHighlight: CaptionHighlightStyle;
  customText?: string;
}

export interface TextCaptionData {
  type: 'text';
  sentences: CaptionSentence[];
  style: CaptionStyle;
}

export type KeyboardCaptionModifier = 'control' | 'shift' | 'alt' | 'meta';
export type KeyboardCaptionPlatform = 'windows' | 'macos' | 'linux';

export interface KeyboardCaptionStep {
  offsetMs: number;
  modifiers: KeyboardCaptionModifier[];
  key: string;
}

export interface KeyboardCaptionData {
  type: 'keyboard';
  steps: KeyboardCaptionStep[];
  followCursor: boolean;
  recordedPlatform: KeyboardCaptionPlatform;
  sourceSessionId: string;
  style: CaptionStyle;
}

export type CaptionData = TextCaptionData | KeyboardCaptionData;

export type ClipShadowSize = 'none' | 'sm' | 'md' | 'lg' | 'custom';
export type ClipShadowMode = 'solid' | 'adaptive';

export interface WebcamAppearance {
  shadowSize: ClipShadowSize;
  shadowBlur: number;
  shadowDistance?: number;
  shadowMode: ClipShadowMode;
  cornerRadius: 'none' | 'sm' | 'md' | 'lg' | 'full' | number;
}

export interface ClipAppearance extends WebcamAppearance {
  shadowColor: string;
  shadowDirection: 'all' | 'bottom' | 'bottom-right' | 'top-left';
  borderEnabled: boolean;
  borderColor: string;
  borderWidth: number;
  frame: ClipFrame;
  frameTitle: string;
  frameColor: string;
  frameTheme?: ClipFrameTheme;
  frameShowMenu: boolean;
  frameShowScrollbars: boolean;
  frameChromeScale: number;
  phoneFrameFill?: PhoneFrameFill;
  animatedFrame?: AnimatedFrameSettings;
}

export type ClipFrame = 'none' | 'safari' | 'windows-95' | 'animated' | 'iphone-16-max' | 'pixel-9-pro';
export type ClipFrameTheme = 'auto' | 'light' | 'dark';

export interface MediaAsset {
  html?: HtmlComposition;
  id: string;
  kind: MediaKind;
  name: string;
  fileName: string | null;
  durationMs: number;
  width: number | null;
  height: number | null;
  src: string;
  origin: 'project' | 'session';
  sessionId?: string;
  sessionPath?: string;
  /** Segment start on the original recording clock; media source time starts at zero. */
  sessionStartMs?: number;
  audioAnalyses?: AudioAnalysis[];
}

export interface ClipBase {
  id: string;
  locked?: boolean;
  kind: ClipKind;
  name: string;
  timelineStartMs: number;
  timelineDurationMs: number;
  sourceInMs: number;
  sourceDurationMs: number;
  playbackRate: number;
  /** Required in persisted v8 compositions; optional while constructing legacy/test input before normalization. */
  transitions?: ClipTransitions;
  enabled: boolean;
  /** Lower values are nearer the foreground. */
  order: number;
  /** Clips sharing a group are linked: timing edits on one apply to all, even when their media differ in length. */
  groupId?: string;
  /** Null explicitly detaches a recorded sidecar; undefined resolves its session association. */
  recordingClipId?: string | null;
  /** Persisted timeline lane for compositing clips; absent on non-visual clips and pre-v4 data. */
  trackId?: string;
}

export interface VisualClip extends ClipBase {
  /** Editable cursor overlay visibility for screen recordings; omitted clips inherit presentation defaults. */
  showCursor?: boolean;
  /** Independent presentation for this recording fragment; omitted clips inherit project settings. */
  cursorSettings?: ScreenCursorSettings;
  /** Clockwise degrees around the framed media center. Missing values mean zero. */
  rotation?: number;
  kind: 'screen' | 'video' | 'image' | 'webcam';
  assetId: string;
  transform: NormalizedTransform;
  crop?: NormalizedCrop;
  appearance: ClipAppearance;
  isMirrored: boolean;
  isMirroredY: boolean;
  /** Holds one decoded video frame for the whole clip duration when present. */
  freezeFrameSourceMs?: number;
  /** Persisted layout preset for visual clips; legacy clips default to custom. */
  cameraLayoutPreset?: CameraLayoutPreset;
  /** Persisted framing preset for visual clips; legacy clips default to custom. */
  cameraFramingPreset?: CameraFramingPreset;
  /** Camera share of the canvas for split layouts, from 0.2 to 0.8. */
  cameraSplitRatio?: number;
  /** Inset around both split regions, normalized against the canvas. */
  cameraSplitPadding?: number;
  /** Whether a webcam overlay keeps its screen-relative size while the canvas zooms. */
  reactToZoom?: boolean;
}

export interface BlurClip extends ClipBase {
  kind: 'blur';
  /** Kept empty by construction so generic clip consumers can safely inspect assetId. */
  assetId: string;
  transform: NormalizedTransform;
  shape: BlurEffectShape;
  mode: BlurEffectMode;
  strength: number;
  feather: number;
  /** Optional for blur clips saved before rounded masks were introduced. */
  cornerRadius?: number;
  tintOpacity: number;
  color: string;
  /** Interior tint for Highlight; tintOpacity controls its intensity independently of the surround. */
  highlightColor?: string;
}

export interface ColorClip extends ClipBase {
  kind: 'color';
  /** Kept empty because generated color clips have no media asset. */
  assetId: string;
  transform: NormalizedTransform;
  fill: ColorFill;
  /** Optional for color layers saved before appearance controls were introduced. */
  opacityEnabled?: ColorLayerStyle['opacityEnabled'];
  opacity?: ColorLayerStyle['opacity'];
  cornerRadius?: ColorLayerStyle['cornerRadius'];
  shadowSize?: ColorLayerStyle['shadowSize'];
  shadowBlur?: ColorLayerStyle['shadowBlur'];
  shadowDistance?: number;
  shadowMode?: ColorLayerStyle['shadowMode'];
  shadowColor?: ColorLayerStyle['shadowColor'];
  shadowDirection?: ColorLayerStyle['shadowDirection'];
  backdropBlurEnabled?: ColorLayerStyle['backdropBlurEnabled'];
  backdropBlur?: ColorLayerStyle['backdropBlur'];
}

export interface ShapeClip extends ClipBase, ShapeLayerStyle {
  kind: 'shape';
  assetId: string;
  transform: NormalizedTransform;
}

export interface AudioClip extends ClipBase {
  kind: 'audio';
  assetId: string;
  role: AudioRole;
  volume: number;
  normalization?: AudioNormalization;
}

export interface CaptionClip extends ClipBase {
  /** Clockwise degrees around the laid-out text center; absent values mean zero. */
  rotation?: number;
  kind: 'caption';
  caption: CaptionData;
  /** Captions sharing this identity render and reorder on one logical text layer. */
  captionLayerId?: string;
  transform?: NormalizedTransform;
  isAiGenerated?: boolean;
}

export type Clip = VisualClip | ColorClip | ShapeClip | BlurClip | AudioClip | CaptionClip;

export interface ClipComposition {
  schemaVersion: number;
  /** Optional minimum duration, independent of source media and clip ends. */
  durationMs?: number;
  assets: MediaAsset[];
  clips: Clip[];
  keyboardCaptionSessions: string[];
  scene?: SceneGraph;
  animations?: CompositionAnimations;
}

export const emptyComposition = (): ClipComposition => ({
  schemaVersion: COMPOSITION_SCHEMA_VERSION,
  assets: [],
  clips: [],
  keyboardCaptionSessions: [],
});

export const clipEndMs = (clip: Pick<ClipBase, 'timelineStartMs' | 'timelineDurationMs'>) =>
  clip.timelineStartMs + clip.timelineDurationMs;

export const isVisualClip = (clip: Clip): clip is VisualClip =>
  clip.kind === 'screen' || clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'webcam';

export const isBlurClip = (clip: Clip): clip is BlurClip => clip.kind === 'blur';
export const isColorClip = (clip: Clip): clip is ColorClip => clip.kind === 'color';
export const isShapeClip = (clip: Clip): clip is ShapeClip => clip.kind === 'shape';
export const isCompositingClip = (clip: Clip): clip is VisualClip | ColorClip | ShapeClip | BlurClip =>
  isVisualClip(clip) || isColorClip(clip) || isShapeClip(clip) || isBlurClip(clip);

export const isAudioClip = (clip: Clip): clip is AudioClip => clip.kind === 'audio';
export const isCaptionClip = (clip: Clip): clip is CaptionClip => clip.kind === 'caption';
export const isTextCaptionClip = (clip: Clip): clip is CaptionClip & { caption: TextCaptionData } =>
  clip.kind === 'caption' && clip.caption.type === 'text';
export const isKeyboardCaptionClip = (clip: Clip): clip is CaptionClip & { caption: KeyboardCaptionData } =>
  clip.kind === 'caption' && clip.caption.type === 'keyboard';

export const captionLayerKey = (clip: CaptionClip): string =>
  clip.captionLayerId
    ? `caption-layer:${clip.captionLayerId}`
    : clip.isAiGenerated
      ? 'caption-layer:legacy-ai'
      : `caption-clip:${clip.id}`;

export const getCaptionTransform = (clip: CaptionClip): NormalizedTransform => {
  if (clip.transform) return clip.transform;
  const placement = clip.caption.style.placement;
  const y = placement === 'top' ? 0.06 : placement === 'center' ? 0.43 : 0.8;
  return { x: 0.1, y, width: 0.8, height: 0.14 };
};
