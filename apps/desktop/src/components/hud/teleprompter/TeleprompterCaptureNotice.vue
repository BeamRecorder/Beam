<script setup lang="ts">
import { onMounted, ref } from 'vue';
import Button from '~/ui/button/Button.vue';
import { capture } from '~/api/capture';
import { useTranslate } from '~/i18n/useTranslate';
import type { TeleprompterCaptureHiding } from './teleprompter-types';

defineProps<{ editing: boolean }>();
const emit = defineEmits<{ error: [message: string] }>();
const { t } = useTranslate('Teleprompter');
const hiding = ref<TeleprompterCaptureHiding>('unsupported');
const busy = ref(false);
const update = async (request: () => Promise<TeleprompterCaptureHiding>) => {
  busy.value = true;
  try {
    hiding.value = await request();
  } catch (error) {
    emit('error', error instanceof Error ? error.message : String(error));
  } finally {
    busy.value = false;
  }
};
onMounted(() => update(capture.getTeleprompterCaptureHiding));
</script>

<template>
  <div v-if="editing && hiding === 'available'" class="capture-notice" role="status">
    <span>{{ t('captureVisible') }}</span>
    <Button
      variant="secondary"
      size="xs"
      :loading="busy"
      :disabled="busy"
      @click="update(capture.enableTeleprompterCaptureHiding)"
      >{{ t('captureHide') }}</Button
    >
  </div>
  <div v-else-if="editing && hiding === 'restart-required'" class="capture-notice" role="status">
    {{ t('captureRestart') }}
  </div>
</template>

<style scoped>
.capture-notice {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: var(--color-warning-light);
  color: var(--text-primary);
  font: 400 12px var(--font-sans);
}
</style>
