import { ref } from 'vue';
import { capture } from '~/api/capture';
import type { CaptureHiding } from '~/api/types/capture-hiding';

/** Setup state for desktops that need help to leave Beam's own windows out of recordings. */
export function useCaptureHiding() {
  const hiding = ref<CaptureHiding>('unsupported');
  const isBusy = ref(false);
  const error = ref('');
  const update = async (request: () => Promise<CaptureHiding>) => {
    isBusy.value = true;
    try {
      hiding.value = await request();
      error.value = '';
    } catch (failure) {
      error.value = failure instanceof Error ? failure.message : String(failure);
    } finally {
      isBusy.value = false;
    }
  };
  return {
    hiding,
    isBusy,
    error,
    refresh: () => update(capture.getCaptureHiding),
    enable: () => update(capture.enableCaptureHiding),
  };
}
