// In-memory fake of the Stripe SDK calls the billing routes make. Tests configure globalThis.__stripe:
// { sessions: {id: session}, customers: {id: customer}, subscriptions: [sub], listError, calls: [] }.
process.env.STRIPE_SECRET_KEY = 'sk_test_in_memory'
function s() { return globalThis.__stripe }
function log(name, arg) { (s().calls ??= []).push([name, arg]) }
function missing(what) { const e = new Error(`No such ${what}`); e.code = 'resource_missing'; e.type = 'StripeInvalidRequestError'; return e }

export default class Stripe {
  constructor() {
    return {
      checkout: { sessions: {
        list: async ({ customer }) => ({ data: Object.values(s().sessions ?? {}).filter(x => x.customer === customer) }),
        retrieve: async (id) => { log('sessions.retrieve', id); const v = s().sessions?.[id]; if (!v) throw missing('session'); return v },
        create: async (params) => { log('sessions.create', params); return { id: 'cs_test_new', url: 'https://checkout.stripe.test/cs_test_new' } },
      } },
      customers: {
        create: async (params) => { log('customers.create', params); return { id: 'cus_test_new' } },
        retrieve: async (id) => { log('customers.retrieve', id); const v = s().customers?.[id]; if (!v) throw missing('customer'); return v },
        update: async (id, body) => { log('customers.update', [id, body]); const c = (s().customers ??= {})[id] ??= { id, metadata: {} }; Object.assign(c.metadata, body.metadata ?? {}); return c },
      },
      subscriptions: {
        retrieve: async (id) => { log('subscriptions.retrieve', id); const v = (s().subscriptions ?? []).find(x => x.id === id) ?? s().subscription; if (!v) throw missing('subscription'); return v },
        list: async (args) => { log('subscriptions.list', args); if (s().listError) throw s().listError; return { data: (s().subscriptions ?? []).filter(x => x.customer === args.customer) } },
        cancel: async (id) => { log('subscriptions.cancel', id); const x = (s().subscriptions ?? []).find(y => y.id === id); if (x) x.status = 'canceled'; return x },
      },
    }
  }
}
