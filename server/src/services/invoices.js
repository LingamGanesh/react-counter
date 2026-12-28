const MAX_SAFE = Number.MAX_SAFE_INTEGER;

export function rupeesToPaise(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    throw new Error('Invoice amounts must be finite non-negative INR values');
  }
  const paise = Math.round((amount + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(paise) || paise > MAX_SAFE) {
    throw new Error('Invoice amount exceeds the supported integer paise range');
  }
  return paise;
}

export function buildInvoiceAmounts(lines, taxTreatment, taxAmountPaise = 0) {
  if (!Array.isArray(lines) || lines.length === 0) throw new Error('At least one invoice line is required');
  const subtotalPaise = lines.reduce((sum, line) => {
    const quantity = Number(line.quantity);
    const unitPricePaise = Number(line.unitPricePaise);
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isSafeInteger(unitPricePaise) || unitPricePaise < 0) {
      throw new Error('Invoice line quantity and unit price must be valid');
    }
    const lineTotal = Math.round(quantity * unitPricePaise);
    if (!Number.isSafeInteger(lineTotal) || lineTotal < 0 || !Number.isSafeInteger(sum + lineTotal)) {
      throw new Error('Invoice subtotal exceeds the supported integer paise range');
    }
    return sum + lineTotal;
  }, 0);

  if (!['not_assessed', 'no_tax', 'manual_tax_amount'].includes(taxTreatment)) {
    throw new Error('An explicit tax treatment is required');
  }
  if (!Number.isSafeInteger(taxAmountPaise) || taxAmountPaise < 0) {
    throw new Error('Tax amount must be a non-negative safe integer in paise');
  }
  if (taxTreatment !== 'manual_tax_amount' && taxAmountPaise !== 0) {
    throw new Error('Enter a tax amount only when manual tax treatment is selected');
  }
  if (taxTreatment === 'manual_tax_amount' && taxAmountPaise <= 0) {
    throw new Error('A positive manually determined tax amount is required');
  }
  const totalPaise = subtotalPaise + taxAmountPaise;
  if (!Number.isSafeInteger(totalPaise)) throw new Error('Invoice total exceeds the supported integer paise range');
  return { subtotalPaise, taxAmountPaise, totalPaise };
}
