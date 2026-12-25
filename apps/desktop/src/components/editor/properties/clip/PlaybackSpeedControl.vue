<script setup lang="ts">
import { computed } from 'vue';
import BigSlider from '~/ui/slider/BigSlider.vue';
import Button from '~/ui/button/Button.vue';
import ButtonGroup from '~/ui/button/ButtonGroup.vue';
import { useTranslate } from '~/i18n/useTranslate';

const props = defineProps<{ playbackRate?: number }>();
const emit = defineEmits<{ 'update:playbackRate': [rate: number] }>();
const { t } = useTranslate('ClipPropertiesPanel');
const speedPresets = [0.5, 1, 1.5, 2, 3];
const currentPlaybackRate = computed(() => Math.round((props.playbackRate ?? 1) * 100) / 100);
</script>

<template>
  <div class="playback-speed">
    <BigSlider
      :model-value="currentPlaybackRate"
      :default-value="1"
      :min="0.25"
      :max="4"
      :step="0.05"
      :label="t('playbackSpeed')"
      :format-value="(value) => `${value.toFixed(2)}×`"
      @update:model-value="emit('update:playbackRate', $event)"
    />
    <ButtonGroup full variant="neutral" size="xs">
      <Button
        v-for="preset in speedPresets"
        :key="preset"
        class="preset-pill"
        :variant="Math.abs(currentPlaybackRate - preset) < 0.04 ? 'selected' : 'ghost'"
        size="xs"
        @click="emit('update:playbackRate', preset)"
        >{{ preset }}×</Button
      >
    </ButtonGroup>
  </div>
</template>

<style scoped>
.playback-speed {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
