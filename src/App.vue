<script setup>
import { ref, nextTick, onMounted, onUnmounted } from 'vue'
import { Agent } from '@earendil-works/pi-agent-core'
import PiMsgUser from './components/PiMsgUser.vue'
import PiMsgAssistant from './components/PiMsgAssistant.vue'
import PiMsgTool from './components/PiMsgTool.vue'
import PiMsgThinking from './components/PiMsgThinking.vue'
import PiMsgToolResult from './components/PiMsgToolResult.vue'
import tools from './tools.js'
import { getModel, getProviders, getModels } from '@earendil-works/pi-ai'

const STORAGE_KEY = 'pi-agentchat-config'
function saveConfig() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      provider: provider.value, modelId: modelId.value,
      apiKey: apiKey.value, systemPrompt: systemPrompt.value,
    }))
  } catch { }
}
function loadConfig() {
  try { const r = localStorage.getItem(STORAGE_KEY); return r ? JSON.parse(r) : null } catch { return null }
}
function clearConfig() { try { localStorage.removeItem(STORAGE_KEY) } catch { } }

const provider = ref('openai')
const modelId = ref('gpt-4.1-mini')
const apiKey = ref('')
const systemPrompt = ref('You are a helpful assistant.')
const connectError = ref('')
const showSettings = ref(false)
const configured = ref(false)

const providers = getProviders().filter(p => {
  try { return getModels(p).length > 0 } catch { return false }
})
function availableModels() {
  try {
    return getModels(provider.value).filter(m =>
      !('input' in m) || (Array.isArray(m.input) && (m.input.includes('text') || m.input.length === 0))
    )
  } catch { return [] }
}

function connect() {
  if (!apiKey.value.trim()) { connectError.value = 'API Key is required'; return }
  try {
    const model = getModel(provider.value, modelId.value)
    agent = new Agent({
      initialState: { systemPrompt: systemPrompt.value, model, tools },
      getApiKey: () => apiKey.value,
    })
    agent.subscribe(onAgentEvent)
    configured.value = true; showSettings.value = false
    connectError.value = ''; chatError.value = ''
    saveConfig()
  } catch (e) { connectError.value = `Failed: ${e.message}` }
}

onMounted(() => {
  const saved = loadConfig()
  if (saved?.apiKey) {
    provider.value = saved.provider || 'openai'
    modelId.value = saved.modelId || 'gpt-4.1-mini'
    apiKey.value = saved.apiKey
    systemPrompt.value = saved.systemPrompt || 'You are a helpful assistant.'
    connect()
  }
})

const logLevel = ref('silent')
const levels = ['debug', 'info', 'warn', 'error', 'silent']
function shouldLog(level) {
  return levels.indexOf(level) >= levels.indexOf(logLevel.value)
}
const messages = ref([])
if (typeof window !== 'undefined') {
  window.dbt = {
    getMessages: () => messages.value,
    setLogLevel: (level) => { if (levels.includes(level)) logLevel.value = level },
    testData: () => {
      messages.value = [
        { id: 1,  done: true, role: 'user',      text: 'Hi, what can you do?' },
        { id: 2,  done: true, role: 'assistant', text: 'Hello! I can help you with:\n\n- Get current date/time\n- Math calculations\n- Fetch URLs\n- Generate UUIDs & random numbers\n- Encode/decode (Base64/URL)\n- Format & query JSON\n\nJust tell me what you need!' },
        { id: 3,  done: true, role: 'user',      text: 'What time is it right now?' },
        { id: 4,  done: true, role: 'thinking',  text: 'User wants current date and time. Call get_current_time tool.', done: true },
        { id: 5,  done: true, role: 'assistant', text: 'Let me check.' },
        { id: 6,  done: true, role: 'tool',      text: '[tool] get_current_time({"format":"full"})' },
        { id: 7,  done: true, role: 'tool-result', text: 'Current time: 2026/5/31 14:30:00\nTimezone: Asia/Shanghai\nISO: 2026-05-31T06:30:00.000Z\nUnix ms: 1780000000000' },
        { id: 8,  done: true, role: 'assistant', text: 'It is **May 31, 2026**, **14:30** Beijing time, timezone **Asia/Shanghai**.' },
        { id: 9,  done: true, role: 'user',      text: 'Calculate (sin(45°) + cos(60°)) × 2^10' },
        { id: 10, done: true, role: 'thinking',  text: 'Need to compute (sin45 + cos60) × 2^10. sin45 = 0.7071, cos60 = 0.5, sum = 1.2071. × 1024 = 1235.81.', done: true },
        { id: 11, done: true, role: 'assistant', text: 'Calculating...' },
        { id: 12, done: true, role: 'tool',      text: '[tool] calculate({"expression":"(sin(45 * PI / 180) + cos(60 * PI / 180)) * 2**10"})' },
        { id: 13, done: true, role: 'tool-result', text: '= 1235.81020389' },
        { id: 14, done: true, role: 'assistant', text: 'Result: **(sin(45°) + cos(60°)) × 2¹⁰ ≈ 1235.81**' },
        { id: 15, done: true, role: 'user',      text: 'Generate 3 UUIDs and 2 random numbers (1-100)' },
        { id: 16, done: true, role: 'thinking',  text: 'User wants 3 UUIDs via uuid tool and 2 random ints via random_number tool.', done: true },
        { id: 17, done: true, role: 'assistant', text: 'Sure, generating now.' },
        { id: 18, done: true, role: 'tool',      text: '[tool] uuid({"count":3})' },
        { id: 19, done: true, role: 'tool-result', text: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890\nb2c3d4e5-f6a7-8901-bcde-f12345678901\nc3d4e5f6-a7b8-9012-cdef-123456789012' },
        { id: 20, done: true, role: 'tool',      text: '[tool] random_number({"type":"int","min":1,"max":100,"count":2})' },
        { id: 21, done: true, role: 'tool-result', text: '42\n87' },
        { id: 22, done: true, role: 'assistant', text: 'Done!\n\n**UUIDs:**\n1. `a1b2c3d4-e5f6-7890-abcd-ef1234567890`\n2. `b2c3d4e5-f6a7-8901-bcde-f12345678901`\n3. `c3d4e5f6-a7b8-9012-cdef-123456789012`\n\n**Random numbers:** 42, 87' },
        { id: 23, done: true, role: 'user',      text: 'Create a sample JSON with name, age, hobbies and show it formatted' },
        { id: 24, done: true, role: 'thinking',  text: 'User wants a JSON example. I can write one myself without tools.', done: true },
        { id: 25, done: true, role: 'assistant', text: 'Here is a sample JSON:\n\n```json\n{\n  "name": "Alice",\n  "age": 28,\n  "email": "alice@example.com",\n  "hobbies": ["coding", "running", "reading"],\n  "address": {\n    "city": "Beijing",\n    "district": "Haidian"\n  }\n}\n```\n\nNeed anything else? I can extract specific fields or validate JSON.' },
        { id: 26, done: true, role: 'user',      text: 'Encode "Hello World" in base64' },
        { id: 27, done: true, role: 'thinking',  text: 'User wants base64 encoding of "Hello World". Call encode_decode tool.', done: true },
        { id: 28, done: true, role: 'tool',      text: '[tool] encode_decode({"action":"encode","encoding":"base64","text":"Hello World"})' },
        { id: 29, done: true, role: 'tool-result', text: 'SGVsbG8gV29ybGQ=' },
        { id: 30, done: true, role: 'assistant', text: 'Base64: `SGVsbG8gV29ybGQ=`' },
        { id: 31, done: true, role: 'user',      text: 'What is the weather like?' },
        { id: 32, done: false, role: 'thinking', text: 'User asks about weather. I don\'t have a weather tool available. I should let them know.' },
      ]
    },
  }
}
const loading = ref(false)
const chatError = ref('')
const inputText = ref('')
const msgContainer = ref(null)
let agent = null
let idSeq = 0
let currentId = null
let currentThinkingId = null

function onAgentEvent(event, _signal) {
  if (shouldLog('debug')) console.log('[agent]', event.type, event)
  switch (event.type) {
    case 'message_start': {
      if (event.message.role === 'assistant') {
        const msg = { id: ++idSeq, role: 'assistant', text: '' }
        currentId = msg.id
        messages.value.push(msg)
      }
      break
    }
    case 'message_update': {
      const ev = event.assistantMessageEvent
      if (currentId === null) break
      if (ev.type === 'text_delta') {
        const msg = messages.value.find(m => m.id === currentId)
        if (msg) msg.text += ev.delta
      } else if (ev.type === 'thinking_delta') {
        if (currentThinkingId === null) {
          const t = { id: ++idSeq, role: 'thinking', text: '' }
          currentThinkingId = t.id
          // insert before the assistant message
          const idx = messages.value.findIndex(m => m.id === currentId)
          if (idx >= 0) messages.value.splice(idx, 0, t)
          else messages.value.push(t)
        }
        const t = messages.value.find(m => m.id === currentThinkingId)
        if (t) t.text += ev.delta
      }
      break
    }
    case 'message_end': {
      currentId = null
      currentThinkingId = null
      nextTick(scrollToBottom)
      break
    }
    case 'tool_execution_start': {
      messages.value.push({
        id: ++idSeq, role: 'tool',
        text: `[tool] ${event.toolName}(${JSON.stringify(event.args)})`,
      })
      nextTick(scrollToBottom)
      break
    }
    case 'tool_execution_end': {
      const r = event.result?.details ?? event.result?.text ?? ''
      const text = typeof r === 'string' ? r.slice(0, 500) : JSON.stringify(r).slice(0, 500)
      messages.value.push({ id: ++idSeq, role: 'tool-result', text, isError: event.isError })
      nextTick(scrollToBottom)
      break
    }
    case 'agent_end': {
      loading.value = false; currentId = null
      break
    }
  }
}

async function send() {
  const text = inputText.value.trim()
  if (!text || loading.value) return
  inputText.value = ''
  messages.value.push({ id: ++idSeq, role: 'user', text })
  loading.value = true
  try { await agent.prompt(text) }
  catch (e) { chatError.value = `Error: ${e.message}`; loading.value = false }
}

function disconnect() {
  agent?.abort(); agent = null; configured.value = false
  messages.value = []; loading.value = false; chatError.value = ''; clearConfig()
}

function scrollToBottom() {
  if (msgContainer.value) msgContainer.value.scrollTop = msgContainer.value.scrollHeight
}

onUnmounted(() => agent?.abort())
</script>

<template>
  <div class=" bg-gray-900 text-white font-mono h-screen w-screen flex flex-col text-sm">

    <header class=" border-b flex justify-between py-1 px-4 text-gray-500 items-center">
      <span>{{ configured ? provider + '/' + modelId : 'disconnected' }}</span>
      <div>
        <button class=" p-1 hover:bg-gray-800 mr-2" @click="showSettings = true">settings</button>
        <button class=" p-1 hover:bg-gray-800 " v-if="configured" @click="disconnect">disconnect</button>
      </div>
    </header>

    <div ref="msgContainer" class=" h-full w-full flex flex-col overflow-y-auto min-h-0">
      <div class=" flex flex-col w-full gap-y-4 px-4 py-2">
        <template v-for="msg in messages" :key="msg.id">
          <PiMsgThinking v-if="msg.role === 'thinking'" :text="msg.text" :done="msg.done" />
          <PiMsgAssistant v-else-if="msg.role === 'assistant'" :text="msg.text" :done="msg.done" />
          <PiMsgUser v-else-if="msg.role === 'user'" :text="msg.text" :done="msg.done" />
          <PiMsgTool v-else-if="msg.role === 'tool'" :text="msg.text" :done="msg.done" />
          <PiMsgToolResult v-else-if="msg.role === 'tool-result'" :text="msg.text" :is-error="msg.isError" :done="msg.done" />
        </template>
        <div v-if="loading">Thinking...</div>
        <p v-if="chatError">{{ chatError }}</p>
      </div>
    </div>

    <div class=" border-t h-48 w-full p-1 flex">
      <textarea class=" overflow-y-auto focus:outline-0 h-full w-full resize-none" v-model="inputText" type="text"
        :disabled="loading || !configured" @keydown.enter.prevent="send" />
    </div>

    <teleport to="body">
      <div v-if="showSettings">
        <div @click="showSettings = false"></div>
        <div>
          <span>settings</span>
          <button @click="showSettings = false">&times;</button>

          <label>Provider <select v-model="provider">
              <option v-for="p in providers" :key="p" :value="p">{{ p }}</option>
            </select></label>
          <label>Model <select v-model="modelId">
              <option v-for="m in availableModels()" :key="m.id" :value="m.id">{{ m.name || m.id }}</option>
            </select></label>
          <label>API Key <input v-model="apiKey" type="password" /></label>
          <label>System Prompt <textarea v-model="systemPrompt" rows="2"></textarea></label>

          <p v-if="connectError">{{ connectError }}</p>
          <button @click="connect">{{ configured ? 'save & reconnect' : 'connect' }}</button>
        </div>
      </div>
    </teleport>
  </div>
</template>
