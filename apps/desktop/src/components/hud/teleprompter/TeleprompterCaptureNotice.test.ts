import { createI18n } from 'vue-i18n';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '~/i18n/en/editor.json';
import TeleprompterCaptureNotice from './TeleprompterCaptureNotice.vue';

const capture = vi.hoisted(() => ({
  getCaptureHiding: vi.fn(),
  enableCaptureHiding: vi.fn(),
}));
vi.mock('~/api/capture', () => ({ capture }));

const mountNotice = async (editing = true) => {
  const i18n = createI18n({ legacy: false, locale: 'en', messages: { en: { Teleprompter: en.Teleprompter } } });
  const wrapper = mount(TeleprompterCaptureNotice, { props: { editing }, global: { plugins: [i18n] } });
  await flushPromises();
  return wrapper;
};

describe('TeleprompterCaptureNotice', () => {
  beforeEach(() => vi.resetAllMocks());

  it('warns that the script is recorded, then asks for a new login once hiding is installed', async () => {
    capture.getCaptureHiding.mockResolvedValue('available');
    capture.enableCaptureHiding.mockResolvedValue('restart-required');
    const wrapper = await mountNotice();
    expect(wrapper.text()).toContain(en.Teleprompter.captureVisible);
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toBe(en.Teleprompter.captureRestart);
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it.each(['active', 'unsupported'])('stays out of the way when hiding is %s', async (state) => {
    capture.getCaptureHiding.mockResolvedValue(state);
    expect((await mountNotice()).text()).toBe('');
  });

  it('never covers the script while reading', async () => {
    capture.getCaptureHiding.mockResolvedValue('available');
    expect((await mountNotice(false)).text()).toBe('');
  });

  it('reports a failed installation until a new attempt succeeds', async () => {
    capture.getCaptureHiding.mockResolvedValue('available');
    capture.enableCaptureHiding.mockRejectedValueOnce(new Error('read-only home'));
    capture.enableCaptureHiding.mockResolvedValueOnce('restart-required');
    const wrapper = await mountNotice();
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('read-only home');
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.text()).toBe(en.Teleprompter.captureRestart);
  });
});
