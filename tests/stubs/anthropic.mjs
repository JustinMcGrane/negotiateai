// In-memory fake of the Anthropic SDK streaming call. Tests read globalThis.__ai.calls and may set __ai.reply.
function ai() { return (globalThis.__ai ??= { calls: [], reply: 'ok' }) }
export default class Anthropic {
  constructor() {
    this.messages = {
      stream: async (args) => {
        ai().calls.push(args)
        const text = ai().reply
        return (async function* () { yield { type: 'content_block_delta', delta: { type: 'text_delta', text } } })()
      },
    }
  }
}
