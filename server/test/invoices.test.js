import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInvoiceAmounts, rupeesToPaise } from '../src/services/invoices.js';

test('converts INR to safe integer paise', () => {
  assert.equal(rupeesToPaise(125.5), 12550);
  assert.equal(rupeesToPaise(0), 0);
});

test('rejects invalid INR amounts', () => {
  for (const value of [-1, NaN, Infinity, '25', Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => rupeesToPaise(value));
  }
});

test('invoice totals use paise and require explicit tax treatment', () => {
  const lines = [
    { quantity: 2, unitPricePaise: 10550 },
    { quantity: 1, unitPricePaise: 2500 }
  ];
  assert.deepEqual(buildInvoiceAmounts(lines, 'not_assessed'), {
    subtotalPaise: 23600, taxAmountPaise: 0, totalPaise: 23600
  });
  assert.deepEqual(buildInvoiceAmounts(lines, 'manual_tax_amount', 4248), {
    subtotalPaise: 23600, taxAmountPaise: 4248, totalPaise: 27848
  });
});

test('rejects implicit or inconsistent tax inputs', () => {
  const lines = [{ quantity: 1, unitPricePaise: 10000 }];
  assert.throws(() => buildInvoiceAmounts(lines, undefined), /explicit tax treatment/);
  assert.throws(() => buildInvoiceAmounts(lines, 'no_tax', 100), /only when manual tax/);
  assert.throws(() => buildInvoiceAmounts(lines, 'manual_tax_amount', 0), /positive manually determined/);
  assert.throws(() => buildInvoiceAmounts(lines, 'manual_tax_amount', 0.5), /safe integer/);
});

test('rejects unsafe line multiplication and totals', () => {
  assert.throws(() => buildInvoiceAmounts([{ quantity: Number.MAX_SAFE_INTEGER, unitPricePaise: 2 }], 'no_tax'));
  assert.throws(() => buildInvoiceAmounts([{ quantity: 1, unitPricePaise: Number.MAX_SAFE_INTEGER }], 'manual_tax_amount', 1));
});
