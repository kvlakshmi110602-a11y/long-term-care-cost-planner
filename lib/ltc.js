"use strict";
/**
 * Long-Term Care Cost Planner — pure calculation core.
 * All money is integer cents. All care costs are ILLUSTRATIVE sample
 * figures for learning, not quotes, market data, or financial advice.
 */

// Illustrative sample monthly costs in today's dollars (cents).
const CARE_SETTINGS = {
  "home-care":        { label: "Home care (aide, part-time)", monthlyCents: 520000 },
  "assisted-living":  { label: "Assisted living",             monthlyCents: 580000 },
  "memory-care":      { label: "Memory care",                 monthlyCents: 740000 },
  "nursing-semi":     { label: "Nursing home (semi-private)", monthlyCents: 980000 },
  "nursing-private":  { label: "Nursing home (private room)", monthlyCents: 1150000 },
};

const DEFAULT_PROFILE = {
  currentAge: 55,
  careStartAge: 80,
  setting: "assisted-living",
  durationYears: 3,
  inflationPct: 3,
  earmarkedSavingsCents: 15000000,   // $150,000
  monthlyIncomeCents: 250000,        // $2,500/mo available during care
  insuranceMonthlyBenefitCents: 400000, // $4,000/mo sample policy benefit
  insuranceBenefitYears: 3,
  eliminationDays: 90,
  savingsReturnPct: 4,
};

const round = Math.round;

function validate(p) {
  const errors = {};
  if (!p || typeof p !== "object") return { profile: "Profile object required" };
  const num = (k) => typeof p[k] === "number" && Number.isFinite(p[k]);
  if (!num("currentAge") || p.currentAge < 18 || p.currentAge > 100) errors.currentAge = "Age must be 18–100";
  if (!num("careStartAge") || p.careStartAge < 18 || p.careStartAge > 110) errors.careStartAge = "Care start age must be 18–110";
  else if (num("currentAge") && p.careStartAge < p.currentAge) errors.careStartAge = "Care cannot start before current age";
  if (!CARE_SETTINGS[p.setting]) errors.setting = "Unknown care setting";
  if (!num("durationYears") || p.durationYears <= 0 || p.durationYears > 20) errors.durationYears = "Duration must be >0 and ≤20 years";
  if (!num("inflationPct") || p.inflationPct < 0 || p.inflationPct > 10) errors.inflationPct = "Inflation must be 0–10%";
  for (const k of ["earmarkedSavingsCents", "monthlyIncomeCents", "insuranceMonthlyBenefitCents"]) {
    if (!num(k) || p[k] < 0) errors[k] = "Must be a non-negative amount (cents)";
  }
  if (!num("insuranceBenefitYears") || p.insuranceBenefitYears < 0 || p.insuranceBenefitYears > 20)
    errors.insuranceBenefitYears = "Benefit period must be 0–20 years";
  if (![0, 30, 60, 90, 180].includes(p.eliminationDays)) errors.eliminationDays = "Elimination period must be 0, 30, 60, 90, or 180 days";
  if (!num("savingsReturnPct") || p.savingsReturnPct < 0 || p.savingsReturnPct > 12) errors.savingsReturnPct = "Return must be 0–12%";
  return errors;
}

/** Monthly cost (cents) inflated from today to `yearsFromNow`. */
function inflatedMonthlyCents(setting, inflationPct, yearsFromNow) {
  return round(CARE_SETTINGS[setting].monthlyCents * Math.pow(1 + inflationPct / 100, yearsFromNow));
}

/**
 * Total cost of care: sum over each care year, inflating annually.
 * Fractional final year is pro-rated.
 */
function totalCareCostCents(setting, inflationPct, yearsUntilStart, durationYears) {
  let total = 0;
  let remaining = durationYears;
  let year = 0;
  while (remaining > 0) {
    const slice = Math.min(1, remaining);
    const monthly = CARE_SETTINGS[setting].monthlyCents *
      Math.pow(1 + inflationPct / 100, yearsUntilStart + year);
    total += monthly * 12 * slice;
    remaining -= slice;
    year += 1;
  }
  return round(total);
}

/** Insurance payout: benefit starts after elimination days, capped by benefit years and by actual cost. */
function insurancePayoutCents(p, monthlyAtStartCents, totalCostCents) {
  if (!p.insuranceMonthlyBenefitCents || !p.insuranceBenefitYears) return 0;
  const eliminationMonths = p.eliminationDays / 30;
  const eligibleMonths = Math.max(0, Math.min(p.durationYears * 12, p.insuranceBenefitYears * 12) - eliminationMonths);
  const cappedMonthly = Math.min(p.insuranceMonthlyBenefitCents, monthlyAtStartCents);
  return Math.min(round(cappedMonthly * eligibleMonths), totalCostCents);
}

/** Monthly saving needed (cents) to accumulate `gapCents` in `years` at `returnPct`. */
function monthlySavingNeededCents(gapCents, years, returnPct) {
  if (gapCents <= 0) return 0;
  if (years <= 0) return gapCents; // needed now, as a lump sum
  const months = round(years * 12);
  const r = returnPct / 100 / 12;
  if (r === 0) return round(gapCents / months);
  return round(gapCents * r / (Math.pow(1 + r, months) - 1));
}

function statusFor(coverageRatio) {
  if (coverageRatio >= 1) return "fully-funded";
  if (coverageRatio >= 0.75) return "mostly-funded";
  if (coverageRatio >= 0.4) return "partially-funded";
  return "underfunded";
}

function analyze(input) {
  const p = { ...DEFAULT_PROFILE, ...input };
  const errors = validate(p);
  if (Object.keys(errors).length) { const e = new Error("Validation failed"); e.errors = errors; throw e; }

  const yearsUntilStart = p.careStartAge - p.currentAge;
  const monthlyTodayCents = CARE_SETTINGS[p.setting].monthlyCents;
  const monthlyAtStartCents = inflatedMonthlyCents(p.setting, p.inflationPct, yearsUntilStart);
  const totalCostCents = totalCareCostCents(p.setting, p.inflationPct, yearsUntilStart, p.durationYears);
  const insuranceCents = insurancePayoutCents(p, monthlyAtStartCents, totalCostCents);
  const incomeCents = Math.min(round(p.monthlyIncomeCents * p.durationYears * 12), totalCostCents);
  const savingsUsedCents = Math.min(p.earmarkedSavingsCents, Math.max(0, totalCostCents - insuranceCents - incomeCents));
  const fundedCents = Math.min(totalCostCents, insuranceCents + incomeCents + p.earmarkedSavingsCents);
  const gapCents = Math.max(0, totalCostCents - fundedCents);
  const coverageRatio = totalCostCents === 0 ? 1 : fundedCents / totalCostCents;

  // How long earmarked savings alone would cover the net monthly cost.
  const netMonthlyCents = Math.max(0, monthlyAtStartCents - p.monthlyIncomeCents -
    (p.insuranceBenefitYears > 0 ? Math.min(p.insuranceMonthlyBenefitCents, monthlyAtStartCents) : 0));
  const savingsRunwayMonths = netMonthlyCents === 0 ? null
    : Math.floor(p.earmarkedSavingsCents / netMonthlyCents);

  return {
    setting: p.setting, settingLabel: CARE_SETTINGS[p.setting].label,
    yearsUntilStart, monthlyTodayCents, monthlyAtStartCents, totalCostCents,
    funding: { insuranceCents, incomeCents, savingsUsedCents, fundedCents, gapCents },
    coverageRatio: round(coverageRatio * 1000) / 1000,
    status: statusFor(coverageRatio),
    eliminationCostCents: round(monthlyAtStartCents * (p.eliminationDays / 30)),
    netMonthlyCents, savingsRunwayMonths,
    monthlySavingNeededCents: monthlySavingNeededCents(gapCents, yearsUntilStart, p.savingsReturnPct),
    disclaimer: "Illustrative sample costs only — not a quote or financial advice.",
  };
}

/** Same profile across every care setting. */
function compareSettings(input) {
  return Object.keys(CARE_SETTINGS).map((setting) => {
    const r = analyze({ ...input, setting });
    return { setting, label: r.settingLabel, monthlyAtStartCents: r.monthlyAtStartCents,
             totalCostCents: r.totalCostCents, gapCents: r.funding.gapCents, status: r.status };
  }).sort((a, b) => a.totalCostCents - b.totalCostCents);
}

/** Sensitivity: duration 1/3/5 years and inflation −1/base/+1. */
function sensitivity(input) {
  const p = { ...DEFAULT_PROFILE, ...input };
  const byDuration = [1, 3, 5].map((durationYears) => {
    const r = analyze({ ...p, durationYears });
    return { durationYears, totalCostCents: r.totalCostCents, gapCents: r.funding.gapCents };
  });
  const byInflation = [-1, 0, 1].map((delta) => {
    const inflationPct = Math.max(0, p.inflationPct + delta);
    const r = analyze({ ...p, inflationPct });
    return { inflationPct, totalCostCents: r.totalCostCents, gapCents: r.funding.gapCents };
  });
  return { byDuration, byInflation };
}

function createStore() {
  const items = new Map(); let nextId = 1;
  return {
    add(name, profile) {
      const result = analyze(profile); // validates
      const item = { id: nextId++, name: String(name || "Scenario"), profile: { ...DEFAULT_PROFILE, ...profile }, result };
      items.set(item.id, item); return item;
    },
    list: () => [...items.values()],
    remove: (id) => items.delete(Number(id)),
  };
}

module.exports = { CARE_SETTINGS, DEFAULT_PROFILE, validate, inflatedMonthlyCents,
  totalCareCostCents, insurancePayoutCents, monthlySavingNeededCents,
  analyze, compareSettings, sensitivity, createStore };
