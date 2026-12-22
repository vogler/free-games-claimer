// run with: node --test test/birthday.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBirthday } from '../src/birthday.js';

test('valid date', () => {
  assert.deepEqual(parseBirthday(' 2001-02-09\n'), { Year: '2001', Month: '02', Day: '09' });
});

test('missing or invalid date', () => {
  for (const t of [undefined, '', '2001-2-9', '9.2.2001', '2001-13-01', '2001-02-30', '2023-02-29', '1850-01-01', '2999-01-01']) assert.equal(parseBirthday(t), null, String(t));
});
