// In-memory fake of the Anthropic SDK. Tests read globalThis.__ai.calls and may set
// __ai.reply, __ai.fail, or __ai.createReply for messages.create.
function ai() { return (globalThis.__ai ??= { calls: [], reply: 'ok' }) }
export default class Anthropic {
  constructor() {
    this.messages = {
      stream: async (args) => {
        ai().calls.push(args)
        const text = ai().reply
        return (async function* () { yield { type: 'content_block_delta', delta: { type: 'text_delta', text } } })()
      },
      create: async (args) => {
        ai().calls.push(args)
        if (ai().fail) throw new Error(ai().fail)
        const text = ai().createReply ?? ai().reply
        return { content: [{ type: 'text', text: typeof text === 'string' ? text : JSON.stringify(text) }] }
      },
    }
  }
}
