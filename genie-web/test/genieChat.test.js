import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createElement, Children } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

test('renders previews, confirmation actions, loading and errors', async () => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { ChatAction, GenieChat } = await vite.ssrLoadModule('/src/components/GenieChat.jsx')
    const selected = []
    const confirmation = { type: 'place', id: 'preview' }
    const element = ChatAction({ message: { preview: { totalAmount: 250 }, cart: [{ dishId: 'd1', quantity: 2 }], confirmation }, confirm: c => selected.push(c), busy: false })
    const button = Children.toArray(element.props.children).find(child => child.type === 'button')
    button.props.onClick()
    assert.deepEqual(selected, [confirmation])
    const cancel = ChatAction({ message: { confirmation: { type: 'cancel', id: 'c', orderId: 12 } }, confirm: c => selected.push(c), busy: true })
    const cancelButton = Children.toArray(cancel.props.children).find(child => child.type === 'button')
    assert.equal(cancelButton.props.disabled, true)
    assert.match(renderToStaticMarkup(element), /Order preview/)
    assert.match(renderToStaticMarkup(cancel), /Confirm cancellation of order #12/)
    const html = renderToStaticMarkup(createElement(GenieChat, { messages: [], busy: true, progress: 'view cart', error: 'Offline', clear() {}, send() {} }))
    assert.match(html, /Running view cart/)
    assert.match(html, /Offline/)
    const unavailable = renderToStaticMarkup(createElement(GenieChat, {
      messages: [], available: false, sessionError: 'Session unavailable', clear() {}, send() {},
    }))
    assert.match(unavailable, /Session unavailable/)
    assert.match(unavailable, /Retry connection/)
    assert.match(unavailable, /disabled=""[^>]*>Send/)
  } finally { await vite.close() }
})
