export type CareSetting = "home-care" | "assisted-living" | "memory-care" | "nursing-semi" | "nursing-private";

export interface LtcProfile {
  currentAge: number;
  careStartAge: number;
  setting: CareSetting;
  durationYears: number;
  inflationPct: number;
  earmarkedSavingsCents: number;
  monthlyIncomeCents: number;
  insuranceMonthlyBenefitCents: number;
  insuranceBenefitYears: number;
  eliminationDays: 0 | 30 | 60 | 90 | 180;
  savingsReturnPct: number;
}

export interface LtcResult {
  setting: CareSetting;
  settingLabel: string;
  yearsUntilStart: number;
  monthlyTodayCents: number;
  monthlyAtStartCents: number;
  totalCostCents: number;
  funding: {
    insuranceCents: number;
    incomeCents: number;
    savingsUsedCents: number;
    fundedCents: number;
    gapCents: number;
  };
  coverageRatio: number;
  status: "fully-funded" | "mostly-funded" | "partially-funded" | "underfunded";
  eliminationCostCents: number;
  netMonthlyCents: number;
  savingsRunwayMonths: number | null;
  monthlySavingNeededCents: number;
  disclaimer: string;
}
