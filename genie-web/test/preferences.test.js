import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultPreferences, normalizePreferences, readPreferences, writePreferences } from '../src/utils/preferences.js'

test('preferences survive a read after writing', () => {
  const data = new Map()
  globalThis.window = { localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  } }
  const preferences = { city: 'Mumbai', diet: 'Vegetarian', budget: 750, allergens: ['dairy', 'soy'] }
  writePreferences(preferences)
  assert.deepEqual(readPreferences(), preferences)
  delete globalThis.window
})

test('invalid saved values fall back to supported preferences', () => {
  assert.deepEqual(normalizePreferences({ city: 'Unknown', diet: 'Unknown', budget: -1, allergens: ['unknown', 'soy', 'soy'] }),
    { ...defaultPreferences, allergens: ['soy'] })
})

test('Jain and eggetarian preferences retain allergens and budget', () => {
  for (const diet of ['Jain', 'Eggetarian']) {
    const preferences = { city: 'Mumbai', diet, budget: 850, allergens: ['peanut', 'dairy'] }
    assert.deepEqual(normalizePreferences(preferences), preferences)
  }
})

test('unavailable or corrupted storage does not prevent startup', () => {
  globalThis.window = { localStorage: { getItem: () => '{bad', setItem: () => { throw new Error('Unavailable') } } }
  assert.deepEqual(readPreferences(), defaultPreferences)
  assert.doesNotThrow(() => writePreferences(defaultPreferences))
  delete globalThis.window
})
