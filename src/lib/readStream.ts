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
  const errMarker = buffer.lastIndexOf('\n\nERROR:')
  if (errMarker !== -1) throw new Error(buffer.slice(errMarker + 8))
  throw new Error('No result in stream')
}
