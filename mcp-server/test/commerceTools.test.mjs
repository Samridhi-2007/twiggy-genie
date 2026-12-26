import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { registerCommerceTools } from '../src/commerceTools.ts';

test('all commerce tools expose schemas and return structured results through an MCP client', async t => {
  const requests = [];
  const server = new McpServer({ name: 'commerce-test', version: '1' });
  registerCommerceTools(server, async (path, options = {}) => {
    requests.push({ path, options });
    const item = { id: 1, dishId: 'D1', restaurantId: 'R1', quantity: 1, unitPrice: 100 };
    const order = { id: 1, restaurantId: 'R1', status: 'PLACED', totalAmount: 100, createdAt: '2026-01-01' };
    const body = path.startsWith('/api/restaurants/search') ? [{ restaurant: { id: 'R1' }, lowestPrice: 100, estimatedDeliveryMinutes: null }]
      : path.endsWith('/menu') ? [{ id: 'D1', restaurant_id: 'R1', name: 'Dish', veg_type: 'veg', jain_friendly: true, allergens: [], price: 100, prep_minutes: 10 }]
      : path === '/api/cart' ? options.method ? item : [item]
      : path.startsWith('/api/orders/preview') ? { confirmationToken: 'preview', totalAmount: 100, expiresAt: '2026-01-01' }
      : path.endsWith('/track') ? { orderId: 1, status: 'PLACED', totalAmount: 100, createdAt: '2026-01-01' }
      : order;
    return Response.json(body);
  });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test-client', version: '1' });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  t.after(async () => { await client.close(); await server.close(); });
  const tools = (await client.listTools()).tools;
  const cases = [
    ['search_restaurants', { city: 'Mumbai', diet: 'jain' }],
    ['get_menu', { restaurantId: 'R1' }],
    ['add_to_cart', { dishId: 'D1', quantity: 1 }],
    ['view_cart', {}], ['preview_order', {}],
    ['place_order', { confirmationToken: '00000000-0000-4000-8000-000000000001' }],
    ['track_order', { orderId: 1 }], ['cancel_order', { orderId: 1 }],
  ];
  assert.deepEqual(tools.map(tool => tool.name).sort(), cases.map(([name]) => name).sort());
  assert.ok(tools.every(tool => tool.inputSchema && tool.outputSchema));
  for (const [name, args] of cases) {
    const result = await client.callTool({ name, arguments: args });
    assert.notEqual(result.isError, true, name);
    assert.deepEqual(result.structuredContent.data, JSON.parse(result.content[0].text), name);
  }
  assert.match(requests[0].path, /diet=jain/);
  const invalid = await client.callTool({ name: 'add_to_cart', arguments: { dishId: 'D1', quantity: 0 } });
  assert.equal(invalid.isError, true);
  const conflict = await client.callTool({ name: 'search_restaurants', arguments: { city: 'Mumbai', diet: 'jain', vegetarian: false } });
  assert.equal(conflict.isError, true);
  assert.match(conflict.content[0].text, /conflict/);
});

test('commerce errors are returned as tool errors', async t => {
  const server = new McpServer({ name: 'commerce-test', version: '1' });
  registerCommerceTools(server, async () => Response.json({ error: 'Cart total exceeds budget' }, { status: 400 }));
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test-client', version: '1' });
  await server.connect(b); await client.connect(a);
  t.after(async () => { await client.close(); await server.close(); });
  const result = await client.callTool({ name: 'preview_order', arguments: {} });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /budget/);
});
