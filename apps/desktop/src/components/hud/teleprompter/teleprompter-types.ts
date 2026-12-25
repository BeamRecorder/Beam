export type TeleprompterMode = 'continuous' | 'line-by-line';
export type TeleprompterTextAlign = 'left' | 'center';
export type TeleprompterTheme = 'system' | 'light' | 'dark';
export const TELEPROMPTER_FONT_SIZE = 36;

export interface TeleprompterDocument {
  schemaVersion: 1;
  text: string;
  mode: TeleprompterMode;
  autoscroll: boolean;
  scrollSpeed: number;
  fontSize: number;
  lineHeight: number;
  textAlign: TeleprompterTextAlign;
  theme: TeleprompterTheme;
  textColor?: string | null;
  windowOpacity?: number;
  updatedAtUtc: string;
}

export type TeleprompterSettings = Pick<
  TeleprompterDocument,
  'mode' | 'autoscroll' | 'scrollSpeed' | 'fontSize' | 'lineHeight' | 'textAlign' | 'textColor' | 'windowOpacity'
>;

export interface TeleprompterSessionContext {
  projectId: string;
  sessionId: string;
}

export type TeleprompterShortcutId =
  | 'teleprompter.toggleVisibility'
  | 'teleprompter.toggleAutoscroll'
  | 'teleprompter.nextLine'
  | 'teleprompter.previousLine';

export const TELEPROMPTER_DEFAULTS: Omit<TeleprompterDocument, 'updatedAtUtc'> = {
  schemaVersion: 1,
  text: '',
  mode: 'continuous',
  autoscroll: true,
  scrollSpeed: 42,
  fontSize: TELEPROMPTER_FONT_SIZE,
  lineHeight: 1.35,
  textAlign: 'left',
  theme: 'system',
  textColor: null,
  windowOpacity: 1,
};

export const createDefaultTeleprompterDocument = (now = new Date().toISOString()): TeleprompterDocument => ({
  ...TELEPROMPTER_DEFAULTS,
  updatedAtUtc: now,
});

export const splitTeleprompterLines = (text: string): string[] => {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  return lines.length > 0 ? lines : [''];
};

export const clampTeleprompterLine = (index: number, lineCount: number): number => {
  if (lineCount <= 0) return 0;
  return Math.max(0, Math.min(Math.trunc(index), lineCount - 1));
};

export interface TeleprompterViewState {
  document: TeleprompterDocument;
  session: TeleprompterSessionContext | null;
  activeLine: number;
  scrollTop: number;
  isEditing: boolean;
  isPaused: boolean;
  error: string;
}

/** Whether the desktop leaves the teleprompter out of recordings, on platforms that need setup for it. */
export type TeleprompterCaptureHiding = 'unsupported' | 'available' | 'restart-required' | 'active';

/** Native reader presentation, independent from window IPC and playback clocks. */
export interface TeleprompterViewProps {
  document: TeleprompterDocument;
  editing: boolean;
  playing: boolean;
  activeLine: number;
  error: string;
  defaultTextColor: string;
}
