"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { CARE_SETTINGS, DEFAULT_PROFILE, validate, inflatedMonthlyCents,
  totalCareCostCents, insurancePayoutCents, monthlySavingNeededCents,
  analyze, compareSettings, sensitivity, createStore } = require("../lib/ltc");

test("default profile analyzes with a funding breakdown that sums to funded", () => {
  const r = analyze({});
  const f = r.funding;
  assert.ok(r.totalCostCents > 0);
  assert.equal(f.fundedCents + f.gapCents, r.totalCostCents);
  assert.ok(f.insuranceCents > 0 && f.incomeCents > 0);
});

test("inflation compounds monthly cost to care start", () => {
  assert.equal(inflatedMonthlyCents("assisted-living", 0, 25), 580000);
  assert.equal(inflatedMonthlyCents("assisted-living", 3, 25), Math.round(580000 * Math.pow(1.03, 25)));
});

test("total cost inflates each care year and pro-rates fractional years", () => {
  const oneYear = totalCareCostCents("home-care", 0, 0, 1);
  assert.equal(oneYear, 520000 * 12);
  assert.equal(totalCareCostCents("home-care", 0, 0, 0.5), 520000 * 6);
  assert.ok(totalCareCostCents("home-care", 3, 10, 3) > totalCareCostCents("home-care", 0, 10, 3));
});

test("insurance respects elimination period and benefit-year cap", () => {
  const p = { ...DEFAULT_PROFILE, eliminationDays: 90, insuranceBenefitYears: 3, durationYears: 3 };
  const monthly = 1000000, total = 36000000;
  // 36 months − 3 elimination months = 33 × $4,000
  assert.equal(insurancePayoutCents(p, monthly, total), 33 * 400000);
  const capped = { ...p, insuranceBenefitYears: 1, eliminationDays: 0 };
  assert.equal(insurancePayoutCents(capped, monthly, total), 12 * 400000);
});

test("insurance never pays more than monthly cost or total cost", () => {
  const p = { ...DEFAULT_PROFILE, eliminationDays: 0, insuranceMonthlyBenefitCents: 99999999 };
  assert.ok(insurancePayoutCents(p, 500000, 1000000) <= 1000000);
  assert.equal(insurancePayoutCents({ ...p, insuranceMonthlyBenefitCents: 0 }, 500000, 1000000), 0);
});

test("monthly saving needed: zero gap, zero return, and annuity formula", () => {
  assert.equal(monthlySavingNeededCents(0, 10, 4), 0);
  assert.equal(monthlySavingNeededCents(1200000, 1, 0), 100000);
  const m = monthlySavingNeededCents(10000000, 10, 6);
  const fv = m * ((Math.pow(1.005, 120) - 1) / 0.005);
  assert.ok(Math.abs(fv - 10000000) < 2000);
  assert.equal(monthlySavingNeededCents(500000, 0, 4), 500000); // due now
});

test("fully funded when savings cover everything", () => {
  const r = analyze({ earmarkedSavingsCents: 999999999, insuranceMonthlyBenefitCents: 0, monthlyIncomeCents: 0 });
  assert.equal(r.funding.gapCents, 0);
  assert.equal(r.status, "fully-funded");
  assert.equal(r.monthlySavingNeededCents, 0);
});

test("underfunded with no funding sources; gap equals total cost", () => {
  const r = analyze({ earmarkedSavingsCents: 0, insuranceMonthlyBenefitCents: 0, monthlyIncomeCents: 0 });
  assert.equal(r.funding.gapCents, r.totalCostCents);
  assert.equal(r.status, "underfunded");
  assert.equal(r.savingsRunwayMonths, 0);
});

test("elimination cost is the out-of-pocket wait period", () => {
  const r = analyze({ eliminationDays: 90 });
  assert.equal(r.eliminationCostCents, r.monthlyAtStartCents * 3);
  assert.equal(analyze({ eliminationDays: 0 }).eliminationCostCents, 0);
});

test("compareSettings covers all settings sorted by total cost", () => {
  const rows = compareSettings({});
  assert.equal(rows.length, Object.keys(CARE_SETTINGS).length);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].totalCostCents >= rows[i - 1].totalCostCents);
  assert.equal(rows[0].setting, "home-care");
  assert.equal(rows[rows.length - 1].setting, "nursing-private");
});

test("sensitivity: longer care and higher inflation cost more", () => {
  const s = sensitivity({});
  assert.ok(s.byDuration[2].totalCostCents > s.byDuration[0].totalCostCents);
  assert.ok(s.byInflation[2].totalCostCents > s.byInflation[0].totalCostCents);
});

test("validation rejects bad ages, setting, elimination, negatives", () => {
  const e = validate({ ...DEFAULT_PROFILE, careStartAge: 40, setting: "castle", eliminationDays: 45, earmarkedSavingsCents: -1 });
  assert.ok(e.careStartAge && e.setting && e.eliminationDays && e.earmarkedSavingsCents);
  assert.throws(() => analyze({ durationYears: 0 }), /Validation/);
});

test("care starting now needs lump-sum saving for any gap", () => {
  const r = analyze({ currentAge: 80, careStartAge: 80, earmarkedSavingsCents: 0, insuranceMonthlyBenefitCents: 0, monthlyIncomeCents: 0 });
  assert.equal(r.yearsUntilStart, 0);
  assert.equal(r.monthlySavingNeededCents, r.funding.gapCents);
});

test("store adds, lists, deletes scenarios with validation", () => {
  const store = createStore();
  const item = store.add("Plan A", {});
  assert.equal(store.list().length, 1);
  assert.equal(item.name, "Plan A");
  assert.throws(() => store.add("Bad", { setting: "nope" }), /Validation/);
  assert.equal(store.remove(item.id), true);
  assert.equal(store.list().length, 0);
});

test("disclaimer labels sample data honestly", () => {
  assert.match(analyze({}).disclaimer, /not a quote/);
});
