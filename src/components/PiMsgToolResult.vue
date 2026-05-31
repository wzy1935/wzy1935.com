<template>
  <div class="flex gap-1.5">
    <span :class="isError ? 'text-red-400' : 'text-olive-600'" class=" whitespace-pre-wrap">{{ text }}{{ done ? '' : '▊' }}</span>
  </div>
</template>

<script setup>
defineProps({
  text: { type: String, default: '' },
  isError: { type: Boolean, default: false },
  done: { type: Boolean, default: true },
})
</script>
