export const agentUrl = (import.meta.env?.VITE_GENIE_AGENT_URL?.trim() || '/genie-api').replace(/\/$/, '')

async function post(path, body, token, stream = false) {
  const response = await fetch(`${agentUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(stream ? { Accept: 'application/x-ndjson' } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(65000),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error || `Genie could not respond (${response.status}). Please try again.`)
  }
  return response
}

export async function readChatStream(response, onProgress = () => {}) {
  if (!response.headers.get('content-type')?.includes('application/x-ndjson')) return response.json()
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let result
  function consume(line) {
    if (!line.trim()) return
    const event = JSON.parse(line)
    if (event.type === 'progress') onProgress(event)
    else if (event.type === 'error') throw new Error(event.error)
    else if (event.type === 'result') result = event
  }
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const lines = buffer.split('\n')
      buffer = lines.pop()
      lines.forEach(consume)
      if (done) break
    }
    consume(buffer)
    if (!result) throw new Error('Genie returned an incomplete response.')
    return result
  } finally { await reader.cancel().catch(() => {}) }
}

export async function sendToGenie(conversationId, message, token, onProgress, preferences) {
  const response = await post('/api/chat', { conversationId, message, preferences }, token, true)
  const result = await readChatStream(response, onProgress)
  if (typeof result.message !== 'string') throw new Error('Genie returned an unexpected response.')
  return result
}

export async function confirmGenie(conversationId, confirmation, token) {
  if (!['place', 'cancel'].includes(confirmation.type)) throw new Error('Invalid confirmation.')
  const path = confirmation.type === 'place' ? 'order' : 'cancel'
  const response = await post(`/api/confirm/${path}`, { conversationId, confirmationId: confirmation.id }, token)
  return response.json()
}
