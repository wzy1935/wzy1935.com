import { Type } from '@earendil-works/pi-ai'

/**
 * Built-in tools for the Pi Agent chat.
 * Only tools that cannot be done via run_code sandbox are kept:
 * - fetch_url: robust error handling the LLM won't implement correctly
 * - localStorage: Worker has no access
 * - run_code: the sandbox itself
 */

const tools = [

  // ─── 获取 URL ──────────────────────────────────────
  {
    name: 'fetch_url',
    label: 'Fetch URL',
    description: 'Fetch URL content via CORS proxy (api.codetabs.com). GET only. Returns status, content-type, length and body. Max 5MB response size.',
    parameters: Type.Object({
      url: Type.String({ description: 'The URL to fetch (must be http or https)' }),
      maxLength: Type.Optional(Type.Number({ description: 'Maximum characters to return (default: 5000)' })),
    }),
    execute: async (_toolCallId, params, signal) => {
      const url = String(params.url)
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        return {
          content: [{ type: 'text', text: 'Error: Only http and https URLs are allowed.' }],
          details: { error: 'Invalid protocol' },
        }
      }
      try {
        const PROXY = 'https://api.codetabs.com/v1/proxy?quest='
        const resp = await fetch(PROXY + encodeURIComponent(url), { signal })
        const text = await resp.text()
        const maxLen = params.maxLength ?? 5000
        const truncated = text.length > maxLen
        const body = text.slice(0, maxLen)
        const info = `Status: ${resp.status} ${resp.statusText}\nContent-Type: ${resp.headers.get('content-type') ?? 'N/A'}\nLength: ${text.length} chars${truncated ? ` (showing first ${maxLen})` : ''}\n\n${body}`
        return {
          content: [{ type: 'text', text: info }],
          details: { status: resp.status, contentType: resp.headers.get('content-type'), length: text.length, truncated },
        }
      } catch (e) {
        return {
          content: [{ type: 'text', text: `Fetch failed: ${e.message}` }],
          details: { error: e.message, url },
        }
      }
    },
  },

  // ─── localStorage 操作 ────────────────────────────
  {
    name: 'localStorage',
    label: 'localStorage',
    description: 'Read, write, delete, or list keys in localStorage. Actions: "get" / "set" / "delete" / "list".',
    parameters: Type.Object({
      action: Type.String({ description: '"get" / "set" / "delete" / "list"' }),
      key: Type.Optional(Type.String({ description: 'Key (required for get/set/delete)' })),
      value: Type.Optional(Type.String({ description: 'Value to write (required for set)' })),
    }),
    execute: async (_toolCallId, params, _signal) => {
      switch (params.action) {
        case 'get': {
          let v = null
          try { v = localStorage.getItem(params.key) } catch {}
          return {
            content: [{ type: 'text', text: v !== null ? v : 'null (not found)' }],
            details: { action: 'get', key: params.key, found: v !== null },
          }
        }
        case 'set': {
          if (!params.key || params.value === undefined)
            return { content: [{ type: 'text', text: 'Error: key and value required.' }], details: {} }
          try { localStorage.setItem(params.key, params.value) } catch (e) {
            return { content: [{ type: 'text', text: `Error: ${e.message}` }], details: { error: e.message } }
          }
          return {
            content: [{ type: 'text', text: `Written ${params.value.length} chars to "${params.key}".` }],
            details: { action: 'set', key: params.key, length: params.value.length },
          }
        }
        case 'delete': {
          if (!params.key) return { content: [{ type: 'text', text: 'Error: key required.' }], details: {} }
          const existed = localStorage.getItem(params.key) !== null
          try { localStorage.removeItem(params.key) } catch (e) {
            return { content: [{ type: 'text', text: `Error: ${e.message}` }], details: { error: e.message } }
          }
          return {
            content: [{ type: 'text', text: existed ? `Deleted "${params.key}".` : `Key "${params.key}" not found.` }],
            details: { action: 'delete', key: params.key, existed },
          }
        }
        case 'list': {
          const entries = []
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i)
            const v = k ? localStorage.getItem(k) : null
            if (k) entries.push({ key: k, size: v ? v.length : 0 })
          }
          const lines = entries.map(e => `${e.key} (${e.size} chars)`).join('\n') || '(empty)'
          return {
            content: [{ type: 'text', text: `localStorage keys (${entries.length}):\n${lines}` }],
            details: { action: 'list', count: entries.length, entries },
          }
        }
        default:
          return { content: [{ type: 'text', text: `Unknown action "${params.action}". Use get/set/delete/list.` }], details: {} }
      }
    },
  },

  // ─── 运行代码（Web Worker 沙箱） ─────────────────
  {
    name: 'run_code',
    label: 'Run Code',
    description: 'Execute JS in a sandboxed Web Worker. Supports async/await. 10s timeout. No DOM/window/document/localStorage access.',
    parameters: Type.Object({
      code: Type.String({ description: 'JavaScript code to execute. Use return to produce a value. Supports async/await. IMPORTANT: only `return` captures the result — `console.log` is NOT returned. Use `return` at the end to produce a value.' }),
    }),
    execute: async (_toolCallId, params, _signal) => {
      const workerSrc = `
        onmessage = async (e) => {
          try {
            const fn = new Function('return (async () => { ' + e.data + ' })()');
            const result = await fn();
            const text = result === undefined ? '(no return value)' :
              typeof result === 'string' ? result :
              typeof result === 'object' ? JSON.stringify(result, null, 2) :
              String(result);
            postMessage({ type: 'result', data: text });
          } catch (err) {
            postMessage({ type: 'error', data: err.message || String(err) });
          }
        };
      `;
      const blob = new Blob([workerSrc], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);

      let result, error;
      try {
        result = await new Promise((resolve, reject) => {
          const worker = new Worker(url);
          const timer = setTimeout(() => {
            worker.terminate();
            reject(new Error('Execution timed out after 10s'));
          }, 10000);
          worker.onmessage = (e) => {
            clearTimeout(timer);
            worker.terminate();
            if (e.data.type === 'result') resolve(e.data.data);
            else reject(new Error(e.data.data));
          };
          worker.onerror = (e) => {
            clearTimeout(timer);
            worker.terminate();
            reject(new Error(e.message));
          };
          worker.postMessage(params.code);
        });
      } catch (e) {
        error = e.message;
      } finally {
        URL.revokeObjectURL(url);
      }

      return {
        content: [{ type: 'text', text: error ? `Error: ${error}` : String(result) }],
        details: error ? { error } : { result },
      };
    },
  },
]

export default tools
