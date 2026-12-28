import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOffer } from '../src/services/offerCalculator.js';

const base = {
  supplierUnitCost: 70,
  sellingUnitPrice: 100,
  quantity: 100,
  minimumOrderQuantity: 50,
  freightTotal: 500,
  handlingTotal: 100,
  packagingPerUnit: 1,
  otherVariableCostPerUnit: 0,
  commissionType: 'percent',
  commissionValue: 2,
  fixedCampaignCost: 300,
  taxRatePercent: 0,
  sellingTaxTreatment: 'exclusive',
  supplierCostTaxTreatment: 'exclusive',
  comparableRetailerPrice: 110
};

test('calculates contribution, margin, break-even and cash requirement', () => {
  const result = calculateOffer(base);
  assert.equal(result.status, 'positive_contribution');
  assert.equal(result.landedUnitCost, 77);
  assert.equal(result.commissionPerUnit, 2);
  assert.equal(result.contributionPerUnit, 21);
  assert.equal(result.contributionMarginPercent, 21);
  assert.equal(result.breakEvenQuantity, 15);
  assert.equal(result.retailerSavingsPerUnit, 10);
  assert.equal(result.procurementCashOutflow, 7700);
});

test('flags missing tax treatment and does not claim profitability is verified', () => {
  const result = calculateOffer({ ...base, sellingTaxTreatment: 'unknown' });
  assert.equal(result.status, 'incomplete');
  assert.ok(result.warnings.some((warning) => warning.includes('tax treatment')));
});

test('returns no break-even when contribution is zero or negative', () => {
  const result = calculateOffer({ ...base, sellingUnitPrice: 70, commissionValue: 0 });
  assert.equal(result.contributionPerUnit, -7);
  assert.equal(result.breakEvenQuantity, null);
  assert.equal(result.status, 'loss_or_zero_contribution');
});

test('calculates inclusive selling price net of provided tax rate', () => {
  const result = calculateOffer({ ...base, sellingUnitPrice: 118, taxRatePercent: 18, sellingTaxTreatment: 'inclusive' });
  assert.equal(result.netSellingPricePerUnit, 100);
  assert.equal(result.contributionPerUnit, 21);
});

test('does not invent retailer savings when no verified comparison is entered', () => {
  const result = calculateOffer({ ...base, comparableRetailerPrice: null });
  assert.equal(result.retailerSavingsPerUnit, null);
});
