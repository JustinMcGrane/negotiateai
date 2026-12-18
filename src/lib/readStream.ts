// Parses the streaming protocol used by the AI routes:
//   (spaces as keep-alive) then one of:  \n\nRESULT:<json>   \n\nPAYWALL:<json>   \n\nERROR:<message>

export class PaywallError extends Error {
  reason: string
  detail: Record<string, unknown>
  constructor(detail: Record<string, unknown>) {
    super('paywall')
    this.name = 'PaywallError'
    this.reason = String(detail.reason ?? 'general_upgrade')
    this.detail = detail
  }
}

export async function readStream(res: Response): Promise<Record<string, unknown>> {
  const reader = res.body?.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
  }
  const marker = buffer.lastIndexOf('\n\nRESULT:')
  if (marker !== -1) return JSON.parse(buffer.slice(marker + 9))
  const paywallMarker = buffer.lastIndexOf('\n\nPAYWALL:')
  if (paywallMarker !== -1) throw new PaywallError(JSON.parse(buffer.slice(paywallMarker + 10)))
  const errMarker = buffer.lastIndexOf('\n\nERROR:')
  if (errMarker !== -1) throw new Error(buffer.slice(errMarker + 8))
  throw new Error('No result in stream')
}

// For non-streaming 403 responses from routes that gate before doing any work.
export async function readPaywall(res: Response): Promise<PaywallError | null> {
  if (res.status !== 403 && res.status !== 402) return null
  const body = await res.clone().json().catch(() => null)
  return body && body.error === 'paywall' ? new PaywallError(body) : null
}

// For routes that answer with plain JSON when cached and with the stream protocol otherwise.
export async function readAny(res: Response): Promise<Record<string, unknown>> {
  const type = res.headers.get('content-type') ?? ''
  if (type.includes('application/json')) return res.json()
  return readStream(res)
}
