import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANSLATIONS } from './translations';

test('English and Kannada translation dictionaries contain identical non-empty keys', () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  const knKeys = Object.keys(TRANSLATIONS.kn).sort();
  assert.deepEqual(enKeys, knKeys);

  for (const key of enKeys) {
    const k = key as keyof typeof TRANSLATIONS.en;
    assert.ok(TRANSLATIONS.en[k].trim().length > 0, `Missing English translation for ${key}`);
    assert.ok(TRANSLATIONS.kn[k].trim().length > 0, `Missing Kannada translation for ${key}`);
  }
});
