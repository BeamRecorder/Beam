import { ref } from 'vue';

/** When off, timeline edits change only the selected clips and leave their linked clips alone. */
export const isLinkedEditing = ref(true);
