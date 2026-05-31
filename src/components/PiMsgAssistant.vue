<template>
  <div class="flex gap-1.5">
    <div class="flex-1 min-w-0 text-gray-200 leading-relaxed">
      <div v-if="text" v-html="rendered" class="pi-md"></div>
      <span v-if="!done" class="inline-block animate-pulse">▊</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { marked } from 'marked'

const props = defineProps({
  text: { type: String, default: '' },
  done: { type: Boolean, default: true },
})

const rendered = computed(() => {
  if (!props.text) return ''
  return marked.parse(props.text, { breaks: true })
})
</script>

<style>
.pi-md p { margin: 0.2em 0; }
.pi-md code { color: #f9e2af; background: #1e1e2e; padding: 0 4px; border-radius: 2px; font-size: 0.9em; }
.pi-md pre { background: #11111b; color: #a6e3a1; padding: 8px; border-radius: 4px; overflow-x: auto; font-size: 12px; line-height: 1.4; }
.pi-md pre code { background: none; padding: 0; color: inherit; }
.pi-md a { color: #89b4fa; text-decoration: underline; }
.pi-md a:hover { color: #b4d0fb; }
.pi-md strong { font-weight: 700; }
.pi-md em { font-style: italic; }
.pi-md h1, .pi-md h2, .pi-md h3, .pi-md h4 { color: #89dceb; font-weight: 700; margin: 0.3em 0 0.1em; }
.pi-md ul, .pi-md ol { padding-left: 1.5em; margin: 0.2em 0; }
.pi-md li { margin: 0.1em 0; }
.pi-md blockquote { border-left: 2px solid #313244; padding-left: 8px; color: #6c7086; font-style: italic; margin: 0.2em 0; }
.pi-md hr { border: none; border-top: 1px solid #313244; margin: 0.3em 0; }
.pi-md table { border-collapse: collapse; margin: 0.2em 0; font-size: 12px; }
.pi-md th, .pi-md td { border: 1px solid #313244; padding: 2px 6px; text-align: left; }
.pi-md th { color: #89dceb; font-weight: 700; background: #1e1e2e; }
</style>