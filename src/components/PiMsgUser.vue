<template>
  <div class="flex gap-1.5">
    <span class="text-green-500 whitespace-pre-wrap">{{ text }}{{ done ? '' : '▊' }}</span>
  </div>
</template>

<script setup>
defineProps({
  text: { type: String, default: '' },
  done: { type: Boolean, default: true },
})
</script>
