<script setup lang="ts">
import { onMounted } from 'vue';
import Button from '~/ui/button/Button.vue';
import { useTranslate } from '~/i18n/useTranslate';
import { useCaptureHiding } from '../useCaptureHiding';

defineProps<{ editing: boolean }>();
const { t } = useTranslate('Teleprompter');
const { hiding, isBusy, error, refresh, enable } = useCaptureHiding();
onMounted(refresh);
</script>

<template>
  <div v-if="editing && error" class="capture-notice" role="alert">{{ error }}</div>
  <div v-if="editing && hiding === 'available'" class="capture-notice" role="status">
    <span>{{ t('captureVisible') }}</span>
    <Button variant="secondary" size="xs" :loading="isBusy" :disabled="isBusy" @click="enable">{{
      t('captureHide')
    }}</Button>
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
