// The agent is a separate server that invokes MCP tools. This endpoint is optional.
export const agentUrl = import.meta.env.VITE_GENIE_AGENT_URL?.trim() || ''

export async function sendToGenie(messages, preferences, token) {
  if (!agentUrl) throw new Error('Genie is not connected yet. Configure the agent endpoint to enable chat.')
  const response = await fetch(agentUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ messages: messages.map(({ role, content }) => ({ role, content })), preferences }),
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error(`Genie could not respond (${response.status}). Please try again.`)
  const result = await response.json()
  if (typeof result.message !== 'string') throw new Error('Genie returned an unexpected response.')
  return result
}
