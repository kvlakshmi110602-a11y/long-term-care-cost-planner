import { useState } from "react";
import type { FormEvent } from "react";
import type { LtcProfile, LtcResult } from "../types";

const money = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;

const DEFAULTS: LtcProfile = {
  currentAge: 55, careStartAge: 80, setting: "assisted-living", durationYears: 3,
  inflationPct: 3, earmarkedSavingsCents: 15000000, monthlyIncomeCents: 250000,
  insuranceMonthlyBenefitCents: 400000, insuranceBenefitYears: 3,
  eliminationDays: 90, savingsReturnPct: 4,
};

/** Accessible planner form; all math happens server-side in lib/ltc.js via POST /api/analyze. */
export function LtcPlanner() {
  const [profile, setProfile] = useState<LtcProfile>(DEFAULTS);
  const [result, setResult] = useState<LtcResult | null>(null);
  const [error, setError] = useState("");

  const set = (key: keyof LtcProfile, value: string) =>
    setProfile((p) => ({ ...p, [key]: key === "setting" ? value : Number(value) }));

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError("");
    const res = await fetch("/api/analyze", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    const data = await res.json();
    if (!res.ok) { setError(Object.values(data.fields ?? { e: data.error }).join(" ")); return; }
    setResult(data.result as LtcResult);
  }

  return (
    <main>
      <h1>Long-Term Care Cost Planner</h1>
      <p>Illustrative sample costs only — not a quote or financial advice.</p>
      <form onSubmit={onSubmit} aria-describedby="ltc-error">
        <label>Current age
          <input type="number" value={profile.currentAge} onChange={(e) => set("currentAge", e.target.value)} required />
        </label>
        <label>Care starts at age
          <input type="number" value={profile.careStartAge} onChange={(e) => set("careStartAge", e.target.value)} required />
        </label>
        <label>Care setting
          <select value={profile.setting} onChange={(e) => set("setting", e.target.value)}>
            <option value="home-care">Home care (aide, part-time)</option>
            <option value="assisted-living">Assisted living</option>
            <option value="memory-care">Memory care</option>
            <option value="nursing-semi">Nursing home (semi-private)</option>
            <option value="nursing-private">Nursing home (private room)</option>
          </select>
        </label>
        <label>Years of care
          <input type="number" step="0.5" value={profile.durationYears} onChange={(e) => set("durationYears", e.target.value)} required />
        </label>
        <label>Cost inflation %/yr
          <input type="number" step="0.5" value={profile.inflationPct} onChange={(e) => set("inflationPct", e.target.value)} required />
        </label>
        <button type="submit">Run plan</button>
      </form>
      <p id="ltc-error" role="alert">{error}</p>
      <section aria-live="polite">
        {result && (
          <>
            <h2>{result.settingLabel} at age {profile.careStartAge}: {money(result.monthlyAtStartCents)}/month</h2>
            <p>Total cost {money(result.totalCostCents)} · gap {money(result.funding.gapCents)} ({result.status}) ·
               save {money(result.monthlySavingNeededCents)}/month to close it.</p>
            <p>{result.disclaimer}</p>
          </>
        )}
      </section>
    </main>
  );
}
