const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

export function calculateOffer(input) {
  const {
    supplierUnitCost, sellingUnitPrice, quantity, minimumOrderQuantity = 1,
    freightTotal = 0, handlingTotal = 0, packagingPerUnit = 0,
    otherVariableCostPerUnit = 0, commissionType = 'none',
    commissionValue = 0, fixedCampaignCost = 0, taxRatePercent = null,
    sellingTaxTreatment = 'unknown', supplierCostTaxTreatment = 'unknown',
    comparableRetailerPrice = null, supplierPaymentDueBeforeDispatch = true,
    expectedRetailerCollectionDays = null
  } = input;

  const missing = [];
  if (sellingTaxTreatment === 'unknown') missing.push('Selling-price tax treatment is unknown');
  if (supplierCostTaxTreatment === 'unknown') missing.push('Supplier-cost tax treatment is unknown; enter a comparable net cost');
  if (quantity < minimumOrderQuantity) missing.push('Order quantity is below the minimum order quantity');
  if (quantity <= 0) missing.push('Quantity must be greater than zero');
  if (sellingUnitPrice <= 0) missing.push('Selling price must be greater than zero');

  const taxRate = taxRatePercent == null ? null : taxRatePercent / 100;
  let netSellingPrice = sellingUnitPrice;
  if (sellingTaxTreatment === 'inclusive') {
    if (taxRate == null) missing.push('Tax rate is required when selling price is tax-inclusive');
    else netSellingPrice = sellingUnitPrice / (1 + taxRate);
  }

  const freightPerUnit = quantity > 0 ? freightTotal / quantity : 0;
  const handlingPerUnit = quantity > 0 ? handlingTotal / quantity : 0;
  const landedUnitCost = supplierUnitCost + freightPerUnit + handlingPerUnit + packagingPerUnit + otherVariableCostPerUnit;

  let commissionPerUnit = 0;
  if (commissionType === 'percent') commissionPerUnit = netSellingPrice * commissionValue / 100;
  if (commissionType === 'fixed_per_unit') commissionPerUnit = commissionValue;

  const contributionPerUnit = netSellingPrice - landedUnitCost - commissionPerUnit;
  const contributionMarginPercent = netSellingPrice > 0 ? contributionPerUnit / netSellingPrice * 100 : null;
  const contributionTotal = contributionPerUnit * quantity;
  const breakEvenQuantity = contributionPerUnit > 0
    ? Math.ceil(fixedCampaignCost / contributionPerUnit)
    : null;
  const retailerSavings = comparableRetailerPrice == null
    ? null
    : comparableRetailerPrice - sellingUnitPrice;

  const procurementCashOutflow = supplierUnitCost * quantity + freightTotal + handlingTotal + packagingPerUnit * quantity + otherVariableCostPerUnit * quantity;
  const workingCapitalWarning = supplierPaymentDueBeforeDispatch
    ? 'Supplier payment is due before dispatch; ensure this cash is available before confirming procurement.'
    : 'Supplier payment timing is entered as later; verify the actual written terms before relying on it.';

  if (commissionValue < 0 || fixedCampaignCost < 0 || freightTotal < 0 || handlingTotal < 0 ||
      packagingPerUnit < 0 || otherVariableCostPerUnit < 0 || supplierUnitCost < 0) {
    missing.push('Costs and commission cannot be negative');
  }

  return {
    currency: 'INR',
    status: missing.length ? 'incomplete' : contributionPerUnit > 0 ? 'positive_contribution' : 'loss_or_zero_contribution',
    warnings: missing,
    assumptions: [
      'Supplier unit cost must be entered on a consistent tax-adjusted basis; no input tax credit is assumed automatically.',
      'Freight and handling totals are allocated across the entered order quantity.',
      'Fixed campaign cost is excluded from per-unit contribution and used only for break-even calculation.'
    ],
    quantity,
    minimumOrderQuantity,
    netSellingPricePerUnit: round2(netSellingPrice),
    landedUnitCost: round2(landedUnitCost),
    commissionPerUnit: round2(commissionPerUnit),
    contributionPerUnit: round2(contributionPerUnit),
    contributionMarginPercent: contributionMarginPercent == null ? null : round2(contributionMarginPercent),
    contributionTotal: round2(contributionTotal),
    fixedCampaignCost: round2(fixedCampaignCost),
    breakEvenQuantity,
    retailerSavingsPerUnit: retailerSavings == null ? null : round2(retailerSavings),
    retailerSavingsIsPositive: retailerSavings == null ? null : retailerSavings > 0,
    procurementCashOutflow: round2(procurementCashOutflow),
    supplierPaymentDueBeforeDispatch,
    expectedRetailerCollectionDays,
    workingCapitalWarning
  };
}
