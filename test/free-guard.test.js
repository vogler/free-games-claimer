// run with: node --test test/free-guard.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { isFreeButton, isFreeOrder } from '../src/free-guard.js';

test('product page button', () => {
  for (const t of ['get', ' Get ', 'Claim', 'Add to library']) assert.ok(isFreeButton(t), t);
  for (const t of ['Buy Now', 'Pre-Purchase', 'Add to Cart', 'Get Launcher', 'Coming Soon', '']) assert.ok(!isFreeButton(t), t);
});

test('free orders', () => {
  assert.ok(isFreeOrder('Add to library', ''));
  assert.ok(isFreeOrder('Place Order', 'Price €59.99\nSale Discount -€59.99\nTotal\n€0.00'));
  assert.ok(isFreeOrder('PLACE ORDER', 'Total 0,00 Kč'));
});

test('paid or unclear orders', () => {
  for (const t of ['Total €59.99', 'Total\n0,99 Kč', 'Total 1 499 Kč', 'Total €10.00', 'Total €0.00\nTotal €5.00', 'Subtotal €0.00', 'Total: free', '']) assert.ok(!isFreeOrder('Place Order', t), t);
});
