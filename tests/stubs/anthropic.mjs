// In-memory fake of the Anthropic SDK. Tests read globalThis.__ai.calls and may set
// __ai.reply, __ai.fail, __ai.status, __ai.createReply, or __ai.createQueue.
function ai() { return (globalThis.__ai ??= { calls: [], reply: 'ok' }) }

function abortError() {
  return Object.assign(new Error('Request timed out'), { name: 'AbortError' })
}

export default class Anthropic {
  constructor() {
    this.messages = {
      stream: async (args) => {
        ai().calls.push(args)
        const text = ai().reply
        return (async function* () { yield { type: 'content_block_delta', delta: { type: 'text_delta', text } } })()
      },
      create: async (args, options) => {
        ai().calls.push({ args, options })
        const queued = Array.isArray(ai().createQueue) ? ai().createQueue.shift() : null
        const outcome = queued ?? {
          fail: ai().fail,
          status: ai().status,
          reply: ai().createReply ?? ai().reply,
          hang: ai().hang,
        }

        if (outcome.hang) {
          await new Promise((_, reject) => {
            const signal = options?.signal
            if (!signal) return
            if (signal.aborted) {
              reject(abortError())
              return
            }
            signal.addEventListener('abort', () => reject(abortError()), { once: true })
          })
        }

        if (outcome.fail) {
          throw Object.assign(new Error(outcome.fail), outcome.status ? { status: outcome.status } : {})
        }

        const text = outcome.reply
        return { content: [{ type: 'text', text: typeof text === 'string' ? text : JSON.stringify(text) }] }
      },
    }
  }
}
