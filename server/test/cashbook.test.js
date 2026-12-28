import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeCashbook, buildReversal } from '../src/services/cashbook.js';

test('cashbook summary totals income, expenses and net in integer paise', () => {
  assert.deepEqual(summarizeCashbook([
    { direction: 'income', amountPaise: 12550 },
    { direction: 'expense', amountPaise: 2550 },
    { direction: 'income', amountPaise: 500 }
  ]), { incomePaise: 13050, expensePaise: 2550, netPaise: 10500 });
});

test('cashbook summary rejects unsafe or non-positive amounts', () => {
  assert.throws(() => summarizeCashbook([{ direction: 'income', amountPaise: 1.5 }]), /positive safe integer paise/);
  assert.throws(() => summarizeCashbook([{ direction: 'expense', amountPaise: 0 }]), /positive safe integer paise/);
});

test('cashbook summary rejects unknown directions', () => {
  assert.throws(() => summarizeCashbook([{ direction: 'transfer', amountPaise: 100 }]), /Unsupported cashbook direction/);
});

test('reversal creates an opposite-direction entry without mutating original', () => {
  const original = { _id: 'entry-1', direction: 'expense', amountPaise: 4500, paymentMethod: 'upi' };
  const reversal = buildReversal(original, { businessId: 'business-1', actorId: 'user-1', description: 'Duplicate entry correction' });
  assert.equal(reversal.direction, 'income');
  assert.equal(reversal.amountPaise, 4500);
  assert.equal(reversal.reversalOf, 'entry-1');
  assert.equal(reversal.source, 'reversal');
  assert.equal(reversal.paymentMethod, 'upi');
  assert.equal(original.direction, 'expense');
});
