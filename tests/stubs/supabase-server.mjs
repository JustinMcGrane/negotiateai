// In-memory fake of the parts of the Supabase client that the entitlement module uses.
// Tests configure it through globalThis.__db = { tables: {...}, rpc: fn | null }.
function db() { return globalThis.__db }

class Query {
  constructor(table) { this.table = table; this.filters = []; this.op = 'select'; this.payload = null }
  select(_cols, opts) { if (this.op === 'select') this.op = 'select'; this.returning = true; if (opts?.count) this.countOnly = true; return this }
  eq(col, val) { this.filters.push([col, val]); return this }
  // SQL LIKE with % wildcards only, enough for the request_id prefix lookups the routes make.
  like(col, pattern) { const rx = new RegExp('^' + pattern.split('%').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$'); this.likes = [...(this.likes ?? []), [col, rx]]; return this }
  update(p) { this.op = 'update'; this.payload = p; return this }
  insert(p) { this.op = 'insert'; this.payload = p; return this }
  rows() { return (db().tables[this.table] ??= []).filter(r => this.filters.every(([c, v]) => r[c] === v) && (this.likes ?? []).every(([c, rx]) => rx.test(String(r[c] ?? '')))) }
  async single() { const r = this.rows()[0]; return { data: r ?? null, error: r ? null : { message: 'not found' } } }
  async maybeSingle() {
    if (db().failUsageLookup && this.table === 'usage_tracking') return { data: null, error: { message: 'lookup failed' } }
    if (db().failUsageEventsLookup && this.table === 'usage_events') return { data: null, error: { message: 'lookup failed' } }
    return { data: this.rows()[0] ?? null, error: null }
  }
  then(resolve, reject) { return this.run().then(resolve, reject) }
  async run() {
    if (this.op === 'insert') {
      const t = (db().tables[this.table] ??= [])
      if (db().failInsert) return { data: null, error: { message: 'insert failed' } }
      t.push({ ...this.payload }); return { data: null, error: null }
    }
    if (this.op === 'update') {
      const rows = this.rows(); rows.forEach(r => Object.assign(r, this.payload))
      return { data: this.returning ? rows : null, error: null }
    }
    if (this.countOnly) return { data: null, count: this.rows().length, error: null }
    return { data: this.rows(), error: null }
  }
}

// Auth fake: tests set globalThis.__db.user (the signed-in user) and may set createUser / deleteUserError.
function auth() {
  return {
    getUser: async () => ({ data: { user: db().user ?? null }, error: null }),
    signOut: async () => { db().user = null; return { error: null } },
    admin: {
      createUser: async (args) => {
        db().createUserCalls = (db().createUserCalls ?? 0) + 1
        return db().createUser ? db().createUser(args) : { data: { user: { id: 'new-user' } }, error: null }
      },
      deleteUser: async (id) => {
        if (db().deleteUserError) return { error: { message: db().deleteUserError } }
        ;(db().deletedUsers ??= []).push(id)
        return { error: null }
      },
    },
  }
}

export function createServiceClient() {
  return {
    auth: auth(),
    from: (t) => new Query(t),
    rpc: async (name, args) => {
      if (!db().rpc) return { data: null, error: { message: 'function record_usage does not exist' } }
      return db().rpc(name, args)
    },
  }
}
export async function createClient() { return createServiceClient() }
