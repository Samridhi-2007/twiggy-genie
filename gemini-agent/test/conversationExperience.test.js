import test from 'node:test';
import assert from 'node:assert/strict';
import { createAgent } from '../src/agent.js';

const text = value => ({ role: 'model', parts: [{ text: value }] });
const call = (name, args = {}) => ({ role: 'model', parts: [{ functionCall: { name, args } }] });
const result = value => ({ content: [{ type: 'text', text: JSON.stringify(value) }] });

test('a follow-up quantity request produces a cart edit proposal', async () => {
  const cart = [{ dishId: 'D1', restaurantId: 'R1', quantity: 1, unitPrice: 100 }];
  const menu = [{ id: 'D1', restaurant_id: 'R1', name: 'Masala dosa', price: 100, veg_type: 'veg', allergens: [] }];
  const replies = [call('view_cart'), text('Your cart has one masala dosa.'),
    call('propose_cart_edit', { dishId: 'D1', quantity: 2 })];
  const histories = [];
  const agent = createAgent({
    gemini: { async generate(contents) { histories.push(structuredClone(contents)); return replies.shift(); } },
    mcp: {
      async listTools() { return ['view_cart', 'get_menu'].map(name => ({ name, inputSchema: { type: 'object' } })); },
      async callTool(name) {
        if (name === 'view_cart') return result(cart);
        if (name === 'get_menu') return result(menu);
        throw new Error('Unexpected tool');
      },
    },
  });
  await agent.chat('Show my cart', { preferences: { diet: 'Vegetarian', budget: 500 } });
  const edit = await agent.chat('Make it two', { preferences: { diet: 'Vegetarian', budget: 500 } });
  assert.equal(edit.cartEdit.dishId, 'D1');
  assert.equal(edit.cartEdit.quantity, 2);
  assert.match(JSON.stringify(histories.at(-1)), /Your cart has one masala dosa/);
  assert.equal(cart[0].quantity, 1);
});

test('a clarification response is returned to the user', async () => {
  let calls = 0;
  const agent = createAgent({
    gemini: { async generate() { return text('Which dosa would you like?'); } },
    mcp: { async listTools() { return []; }, async callTool() { calls++; } },
  });
  const response = await agent.chat('Add the dosa');
  assert.equal(response.message, 'Which dosa would you like?');
  assert.equal(calls, 0);
});
