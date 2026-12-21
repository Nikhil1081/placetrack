import assert from 'node:assert/strict';
import { test } from 'node:test';
import { updateApplicationSchema } from '../src/validators/schemas.js';

test('rejects unknown fields in application updates', () => {
  const result = updateApplicationSchema.safeParse({
    company: 'Acme',
    compnay: 'Typo',
  });

  assert.equal(result.success, false);
  assert.equal(updateApplicationSchema.safeParse({ company: 'Acme' }).success, true);
});
