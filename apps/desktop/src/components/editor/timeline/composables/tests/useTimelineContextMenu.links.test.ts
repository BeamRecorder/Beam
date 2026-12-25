import { ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { createComposition } from '@beam/engine/commands/clip-engine';
import { createDefaultClipAppearance } from '@beam/engine/shared/composition-defaults';
import type { VisualClip } from '@beam/engine/shared/composition-types';
import type { TimelineTracksEmits } from '../timeline-tracks-types';
import { useTimelineContextMenu } from '../useTimelineContextMenu';

const visual = (id: string, overrides: Partial<VisualClip> = {}): VisualClip => ({
  id,
  kind: 'video',
  name: id,
  assetId: `${id}-asset`,
  trackId: `${id}-track`,
  timelineStartMs: 0,
  timelineDurationMs: 2_000,
  sourceInMs: 0,
  sourceDurationMs: 2_000,
  playbackRate: 1,
  transitions: { entry: null, exit: null },
  enabled: true,
  order: 0,
  transform: { x: 0, y: 0, width: 1, height: 1 },
  appearance: createDefaultClipAppearance('video'),
  isMirrored: false,
  isMirroredY: false,
  ...overrides,
});

const openMenu = (clips: VisualClip[], selected: string[]) => {
  const emit = vi.fn();
  const composition = createComposition(
    clips.map((clip) => ({
      id: clip.assetId,
      kind: 'video' as const,
      name: clip.id,
      fileName: null,
      durationMs: 10_000,
      width: null,
      height: null,
      src: clip.id,
      origin: 'project' as const,
    })),
    clips,
  );
  const menu = useTimelineContextMenu({
    scopeId: ref('links'),
    currentTimeMs: ref(1_000),
    composition: ref(composition),
    zoomElements: ref([]),
    selectedClipId: ref(selected[0] ?? null),
    selectedClipIds: ref(selected),
    selectedZoomId: ref(null),
    selectedZoomIds: ref([]),
    assetFor: () => null,
    emit: emit as unknown as TimelineTracksEmits,
    t: (key: string) => key,
  });
  const target = composition.clips.find((clip) => clip.id === selected[0])!;
  menu.openClipContextMenu(new MouseEvent('contextmenu', { clientX: 1, clientY: 1 }), target);
  const ids = menu.contextMenuItems.value.flatMap((item) => ('id' in item ? [item.id] : []));
  return { menu, emit, ids };
};

describe('timeline link menu', () => {
  it('links separate clips that are selected together', () => {
    const { menu, emit, ids } = openMenu([visual('a'), visual('b')], ['a', 'b']);
    expect(ids).toContain('link');
    expect(ids).not.toContain('unlink');
    menu.handleContextMenuSelect('link');
    expect(emit).toHaveBeenCalledWith('link:clips', { clipIds: ['a', 'b'], linked: true });
  });

  it('unlinks a clip that belongs to a link', () => {
    const { menu, emit, ids } = openMenu([visual('a', { groupId: 'g' }), visual('b', { groupId: 'g' })], ['a']);
    expect(ids).toContain('unlink');
    expect(ids).not.toContain('link');
    menu.handleContextMenuSelect('unlink');
    expect(emit).toHaveBeenCalledWith('link:clips', { clipIds: ['a'], linked: false });
  });

  it('offers both when a new clip can join an existing link', () => {
    const clips = [visual('a', { groupId: 'g' }), visual('b', { groupId: 'g' }), visual('c')];
    expect(openMenu(clips, ['a', 'c']).ids).toEqual(expect.arrayContaining(['link', 'unlink']));
  });

  it('offers neither for one separate clip', () => {
    const { ids } = openMenu([visual('a'), visual('b')], ['a']);
    expect(ids).not.toContain('link');
    expect(ids).not.toContain('unlink');
  });
});
