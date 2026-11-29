const assert = require('node:assert/strict');
const test = require('node:test');
const pricing = require('../lib/pricing');

test('checkout applies the HSN GST rate after a flat coupon', () => {
  const items = [{ id: 1, name: 'Rice', hsn: '1006', price: 200, qty: 2 }];
  const { subtotal, discount, taxable, tax, total } = pricing.computeTotals(items, 'FLAT50');

  assert.deepEqual(
    { subtotal, discount, taxable, tax, total },
    { subtotal: 400, discount: 50, taxable: 350, tax: 17.5, total: 367.5 }
  );
});
