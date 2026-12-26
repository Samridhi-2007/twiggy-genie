import test from 'node:test'
import assert from 'node:assert/strict'
import { readChatStream, sendToGenie, confirmGenie } from '../src/services/agentService.js'

test('formats chat requests and forwards streamed progress and preferences', async () => {
  const original = globalThis.fetch
  const preferences = { city: 'Example City', diet: 'veg', budget: 500, allergens: [] }
  const events = []
  globalThis.fetch = async (url, options) => {
    assert.match(url, /\/api\/chat$/)
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.Accept, 'application/x-ndjson')
    assert.deepEqual(JSON.parse(options.body), { conversationId: 'example', message: 'Find lunch', preferences })
    return new Response('{"type":"progress","tool":"search_restaurants"}\n{"type":"result","message":"Here are your options"}\n', {
      headers: { 'Content-Type': 'application/x-ndjson' },
    })
  }
  try {
    const result = await sendToGenie('example', 'Find lunch', undefined, event => events.push(event.tool), preferences)
    assert.deepEqual(events, ['search_restaurants'])
    assert.equal(result.message, 'Here are your options')
  } finally { globalThis.fetch = original }
})

test('rejects malformed final chat responses', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async () => new Response('{"message":null}', { headers: { 'Content-Type': 'application/json' } })
  try { await assert.rejects(sendToGenie('example', 'Hello'), /unexpected response/) }
  finally { globalThis.fetch = original }
})

test('reads progress and final preview across stream chunks', async () => {
  const progress = []
  const response = new Response(new ReadableStream({ start(controller) {
    const encoder = new TextEncoder()
    controller.enqueue(encoder.encode('{"type":"pro'))
    controller.enqueue(encoder.encode('gress","tool":"view_cart"}\n{"type":"result","message":"Review","preview":{"totalAmount":250},"confirmation":{"type":"place","id":"p"}}\n'))
    controller.close()
  } }), { headers: { 'Content-Type': 'application/x-ndjson' } })
  const result = await readChatStream(response, event => progress.push(event.tool))
  assert.deepEqual(progress, ['view_cart'])
  assert.equal(result.preview.totalAmount, 250)
  assert.equal(result.confirmation.id, 'p')
})

test('reports stream errors and incomplete responses', async () => {
  const response = text => new Response(text, { headers: { 'Content-Type': 'application/x-ndjson' } })
  await assert.rejects(readChatStream(response('{"type":"error","error":"offline"}\n')), /offline/)
  await assert.rejects(readChatStream(response('')), /incomplete/)
})

test('uses distinct confirmation routes and reports request failures', async () => {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) })
    return new Response(JSON.stringify({ result: { status: 'ok' } }), { headers: { 'Content-Type': 'application/json' } })
  }
  try {
    await confirmGenie('c', { type: 'place', id: 'p' }, 'test')
    await confirmGenie('c', { type: 'cancel', id: 'x' }, 'test')
    assert.match(calls[0].url, /confirm\/order$/)
    assert.match(calls[1].url, /confirm\/cancel$/)
    assert.equal(calls[0].body.confirmationId, 'p')
    globalThis.fetch = async () => new Response('{"error":"offline"}', { status: 503 })
    await assert.rejects(sendToGenie('c', 'hello', 'test'), /offline/)
  } finally { globalThis.fetch = original }
})
