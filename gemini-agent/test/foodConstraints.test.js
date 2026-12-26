import test from 'node:test'
import assert from 'node:assert/strict'
import { updateFoodConstraints, dishFits, cartWithinLimit } from '../src/foodConstraints.js'

test('retains vegetarian, allergen and total price requests across turns', () => {
  const first = updateFoodConstraints(null, {}, 'Vegetarian dinner under ₹300, no peanuts')
  const next = updateFoodConstraints(first, {}, 'Make it two')
  assert.deepEqual(next.diets, ['veg'])
  assert.deepEqual(next.allergens, ['peanut'])
  assert.equal(next.maxTotal, 300)
  assert.equal(dishFits({ veg_type: 'veg', allergens: ['peanut'] }, next), false)
  assert.equal(dishFits({ veg_type: 'nonveg', allergens: [] }, next), false)
  assert.equal(dishFits({ veg_type: 'veg', allergens: ['dairy'] }, next), true)
})

test('checks Jain classification, unknown allergens and cart totals', () => {
  const constraints = updateFoodConstraints(null, { diet: 'jain', allergens: ['tree_nut'] }, '')
  assert.equal(dishFits({ veg_type: 'veg', jain_friendly: false, allergens: [] }, constraints), false)
  assert.equal(dishFits({ veg_type: 'veg', jain_friendly: true, allergens: ['tree_nut'] }, constraints), false)
  const unknown = updateFoodConstraints(null, { allergens: ['mustard'] }, '')
  assert.equal(dishFits({ veg_type: 'veg', allergens: [] }, unknown), false)
  assert.equal(cartWithinLimit([{ unitPrice: 120, quantity: 2 }], { price: 70 }, 1, 300), false)
  assert.equal(cartWithinLimit([{ unitPrice: 120, quantity: 2 }], { price: 60 }, 1, 300), true)
})

test('uses the saved budget until the user specifies a task budget', () => {
  const initial = updateFoodConstraints(null, { budget: 500 }, 'Find dinner');
  assert.equal(initial.maxTotal, 500);
  assert.equal(initial.requestedBudget, null);
  const override = updateFoodConstraints(initial, { budget: 500 }, 'My budget is ₹850');
  assert.equal(override.maxTotal, 850);
  assert.equal(updateFoodConstraints(override, { budget: 500 }, 'Make it two').maxTotal, 850);
  assert.equal(cartWithinLimit([{ unitPrice: 250, quantity: 2 }], { price: 100 }, 1, 500), false);
  assert.equal(cartWithinLimit([{ unitPrice: 250, quantity: 2 }], { price: 100 }, 1, 850), true);
});

test('rejects missing or unrecognized allergen data when restrictions apply', () => {
  const constraints = updateFoodConstraints(null, { allergens: ['peanut'] }, '');
  assert.equal(dishFits({ veg_type: 'veg' }, constraints), false);
  assert.equal(dishFits({ veg_type: 'veg', allergens: ['peanuts'] }, constraints), false);
  assert.equal(dishFits({ veg_type: 'veg', allergens: ['unknown'] }, constraints), false);
});
