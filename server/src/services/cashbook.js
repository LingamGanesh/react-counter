export function summarizeCashbook(entries) {
  let incomePaise = 0;
  let expensePaise = 0;
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry.amountPaise) || entry.amountPaise <= 0) {
      throw new TypeError('Cashbook amounts must be positive safe integer paise values.');
    }
    if (entry.direction === 'income') incomePaise += entry.amountPaise;
    else if (entry.direction === 'expense') expensePaise += entry.amountPaise;
    else throw new TypeError('Unsupported cashbook direction.');
    if (!Number.isSafeInteger(incomePaise) || !Number.isSafeInteger(expensePaise)) {
      throw new RangeError('Cashbook total exceeds the supported integer range.');
    }
  }
  return { incomePaise, expensePaise, netPaise: incomePaise - expensePaise };
}

export function buildReversal(original, { businessId, actorId, description }) {
  if (!original || !['income', 'expense'].includes(original.direction)) {
    throw new TypeError('A valid original cashbook entry is required.');
  }
  if (!Number.isSafeInteger(original.amountPaise) || original.amountPaise <= 0) {
    throw new TypeError('Original amount must be positive safe integer paise.');
  }
  return {
    businessId,
    direction: original.direction === 'income' ? 'expense' : 'income',
    amountPaise: original.amountPaise,
    category: 'reversal',
    paymentMethod: original.paymentMethod,
    occurredAt: new Date(),
    reference: String(original._id),
    description,
    source: 'reversal',
    reversalOf: original._id,
    createdBy: actorId
  };
}
