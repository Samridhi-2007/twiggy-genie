import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('menu distinguishes an empty allergen list from missing information', async () => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { MenuView } = await vite.ssrLoadModule('/src/components/MenuView.jsx')
    const html = renderToStaticMarkup(createElement(MenuView, {
      restaurant: { id: 'r1', name: 'Test restaurant', city: 'Pune' },
      dishes: [
        { id: 'd1', name: 'First dish', price: 100, allergens: [] },
        { id: 'd2', name: 'Second dish', price: 120 },
        { id: 'd3', name: 'Third dish', price: 140, allergens: ['peanuts'] },
      ],
      back() {}, add() {},
    }))
    assert.match(html, /Allergens: None listed/)
    assert.match(html, /Allergens: Information unavailable/)
    assert.match(html, /Allergens: Peanuts/)
  } finally {
    await vite.close()
  }
})
