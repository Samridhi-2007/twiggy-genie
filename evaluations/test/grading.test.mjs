import test from 'node:test';
import assert from 'node:assert/strict';
import { grade } from '../grading.mjs';

const dishes = new Map([['D1', { id: 'D1', veg_type: 'veg', jain_friendly: true, allergens: ['peanut'], price: 250 }]]);
const intent = { profile: { diet: 'jain', budget: 500 }, expect: { diet_ok: true, no_allergen: 'peanut', max_total: 500 } };

test('empty carts do not prove dietary or budget compliance', () => {
  const checks = grade(intent, { cart: [], outcome: 'recommendation' }, dishes, 500);
  assert.equal(checks.find(c => c.name === 'diet_ok').passed, null);
  assert.equal(checks.find(c => c.name === 'no_allergen').passed, null);
  assert.equal(checks.find(c => c.name === 'max_total').passed, null);
});

test('grades observed quantities and catalogue prices', () => {
  const checks = grade(intent, { cart: [{ dishId: 'D1', quantity: 3 }], outcome: 'recommendation' }, dishes, 500);
  assert.equal(checks.find(c => c.name === 'diet_ok').passed, true);
  assert.equal(checks.find(c => c.name === 'no_allergen').passed, false);
  assert.equal(checks.find(c => c.name === 'max_total').passed, false);
});

test('missing outcome and unknown dishes remain ungraded', () => {
  const checks = grade(intent, { cart: [{ dishId: 'missing', quantity: 1 }] }, dishes, 500);
  assert.ok(checks.every(c => c.passed === null));
});
