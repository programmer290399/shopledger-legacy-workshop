const assert = require('node:assert/strict');
const test = require('node:test');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

function billedOrder(id, items, coupon = '') {
  const { subtotal, discount, tax, total } = pricing.computeTotals(items, coupon);
  return {
    id,
    date: '05/01/2022',
    status: 'completed',
    items,
    coupon,
    subtotal,
    discount,
    tax,
    total
  };
}

test('SAVE10 invoice matches the billed tax and total for order 1002', () => {
  const order = billedOrder(1002, [
    { name: 'Rice', hsn: '1006', price: 510, qty: 2 }
  ], 'SAVE10');
  assert.equal(order.subtotal, 1020);
  assert.equal(order.discount, 102);
  assert.equal(order.tax, 45.90);
  assert.equal(order.total, 963.90);

  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.tax, 45.90);
  assert.equal(figures.cgst, 22.95);
  assert.equal(figures.sgst, 22.95);
  assert.equal(figures.discount, 102);
  assert.equal(figures.total, 963.90);

  const html = invoice.render(order);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">₹45\.90/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹963\.90/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('the invoice applies the SAVE10 discount cap', () => {
  const order = billedOrder(1004, [
    { name: 'Groundnut oil', hsn: '1508', price: 224, qty: 10 }
  ], 'SAVE10');
  assert.equal(order.discount, 150);
  assert.equal(order.tax, 104.50);
  assert.equal(order.total, 2194.50);

  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 104.50);
  assert.equal(figures.total, 2194.50);
});

test('without a coupon the invoice uses the 5% and 12% HSN rates', () => {
  const order = billedOrder(1001, [
    { name: 'Rice', hsn: '1006', price: 100, qty: 1 },
    { name: 'Ghee', hsn: '0405', price: 100, qty: 1 }
  ]);
  assert.equal(order.tax, 17);
  assert.equal(order.total, 217);

  const figures = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [5, 5],
    [12, 12]
  ]);
  assert.equal(figures.tax, 17);
  assert.equal(figures.cgst, 8.50);
  assert.equal(figures.sgst, 8.50);
  assert.equal(figures.total, 217);
});

test('an 18% HSN order without a coupon matches the invoice', () => {
  const order = billedOrder(1008, [
    { name: 'Tea', hsn: '0902', price: 100, qty: 1 }
  ]);
  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(order.tax, 18);
  assert.equal(order.total, 118);
  assert.equal(figures.tax, 18);
  assert.equal(figures.total, 118);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
});

test('GST reconciliation flags the invoice difference and skips cancelled orders', () => {
  const rice = { name: 'Rice', hsn: '1006', price: 100, qty: 1 };
  const tea = { name: 'Tea', hsn: '0902', price: 100, qty: 1 };
  const result = reports.getGstReconciliation({
    orders: [
      billedOrder(1, [rice]),
      { ...billedOrder(2, [tea]), tax: 17, total: 117 },
      { ...billedOrder(3, [rice]), tax: 4, total: 104, status: 'cancelled' }
    ]
  });

  assert.equal(result.totalChecked, 2);
  assert.equal(result.mismatchCount, 1);
  assert.equal(result.totalDelta, 1);
  assert.deepEqual(
    result.rows.map(({ orderId, ledgerTax, invoiceTax, delta, matched }) =>
      [orderId, ledgerTax, invoiceTax, delta, matched]),
    [[1, 5, 5, 0, true], [2, 17, 18, 1, false]]
  );
});

test('invoice matches the billed total and GST for a mixed-rate order with a capped coupon', () => {
  const order = billedOrder(1009, [
    { name: 'Rice', hsn: '1006', price: 1000, qty: 1 },
    { name: 'Ghee', hsn: '0405', price: 1000, qty: 1 }
  ], 'SAVE10');

  const { total, tax, discount, cgst, sgst, rows } = invoice.computeInvoiceFigures(order);
  assert.deepEqual(
    { total, tax, discount, cgst, sgst },
    { total: 2007.25, tax: 157.25, discount: 150, cgst: 78.63, sgst: 78.62 }
  );
  assert.deepEqual(rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [5, 46.25],
    [12, 111]
  ]);
});

test('legacy invoice GST overrides are stored as percentages', () => {
  const figures = invoice.computeInvoiceFigures({
    items: [
      { name: 'Legacy item A', price: 100, qty: 1, gstRate: 1 },
      { name: 'Legacy item B', price: 100, qty: 1, gstRate: '5' }
    ]
  });

  assert.equal(figures.tax, 6);
  assert.equal(figures.total, 206);
  assert.deepEqual(figures.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [1, 1],
    [5, 5]
  ]);
});
