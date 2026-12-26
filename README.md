# Long-Term Care Cost Planner

A full-stack sample project by **Venkata Lakshmi Kothapalli** (Full Stack Developer, United States).
It projects what long-term care could cost at a chosen start age, then checks how
earmarked savings, monthly income, and a sample insurance benefit would fund it —
and shows the gap plus the monthly saving needed to close it.

> **Sample data only.** All care costs are illustrative figures invented for learning.
> This is not a quote, not market data, and not financial advice. No real customer or
> company data is used.

## What it does

- **Five care settings** with illustrative monthly costs in today's dollars:
  home care ($5,200), assisted living ($5,800), memory care ($7,400),
  nursing home semi-private ($9,800), nursing home private ($11,500).
- **Inflation projection**: monthly cost is compounded from today to the care-start
  age, and keeps inflating through each year of care (fractional years pro-rated).
- **Funding stack**: sample insurance benefit (with **elimination period** of
  0/30/60/90/180 days and a **benefit-year cap**, never paying more than the monthly
  or total cost), monthly income during care, and earmarked savings.
- **Gap analysis**: funded amount, gap, coverage ratio, and a status band
  (fully / mostly / partially funded, underfunded).
- **Action number**: monthly saving needed from now until care starts to close the
  gap (annuity formula at an assumed return; lump sum if care starts now).
- **Extras**: out-of-pocket cost during the elimination period, savings runway in
  months at the net monthly cost, side-by-side comparison of all five settings, and
  sensitivity to duration (1/3/5 years) and inflation (−1/base/+1%).

Default example: age 55, assisted living from age 80 for 3 years at 3% inflation —
$5,800/month today becomes **$12,144/month** at 80, **$450,427** total. A $4,000/month
sample benefit (90-day elimination), $2,500/month income, and $150,000 earmarked
savings fund $372,000, leaving a **$78,427 gap** — closed by saving about **$153/month**
until 80 at an assumed 4% return.

## Tech stack

React.js, TypeScript, JavaScript, HTML5, CSS3, Node.js REST APIs, Jest-style testing
(Node's built-in test runner, zero runtime dependencies), WCAG accessibility
(labels, `aria-live` results, table captions/scope, visible focus).

## Architecture

One pure core, `lib/ltc.js`, holds the sample cost table, validation, and every
calculation, shared by the REST API and the tests so UI, API, and tests can never
disagree. `server/server.js` is a zero-dependency Node.js REST API;
`public/index.html` is the accessible demo page and `src/` mirrors it in
React + TypeScript. Saved scenarios live in an in-memory store (reset on restart).

```mermaid
flowchart LR
    UI["Planner UI<br/>React + TypeScript"] --> API["POST /api/analyze<br/>Node.js REST API"]
    API --> CORE["lib/ltc.js<br/>inflation · funding · gap"]
    CORE --> OUT["Results<br/>gap + saving plan"]
    API --> VAL["Validation<br/>400 + field errors"]
    CORE --> CMP["Compare + sensitivity<br/>settings · duration · inflation"]
    UI --> SCN["Saved scenarios<br/>in-memory via REST"]
```

![Architecture diagram](docs/architecture.svg)

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/settings` | Sample care settings + default profile |
| POST | `/api/analyze` | Result + setting comparison + sensitivity |
| GET | `/api/scenarios` | List saved scenarios |
| POST | `/api/scenarios` | Save `{ name, profile }` |
| DELETE | `/api/scenarios/:id` | Delete a scenario |

Invalid profiles return `400` with per-field errors. All money is integer cents.

## Run it

```bash
npm start        # http://localhost:3028  (PORT env var overrides)
npm test         # 15 tests, Node built-in runner, no install needed
```

Try: POST `/api/analyze` with `{}` for the default profile, then set
`eliminationDays` to 180 and watch the insurance payout fall and the
out-of-pocket elimination cost rise; then switch `setting` to
`nursing-private` and compare the gap.

## Honest limits

Illustrative costs (no location/regional pricing), no taxes, no Medicaid/Medicare
rules, no policy premiums or inflation riders, savings return is a single assumed
rate, scenarios are in-memory only. In production, costs and benefits would come
from pricing/product services and the UI would never present an estimate as a quote.

Contact: vlakshmik1106@gmail.com · Portfolio: https://venkata-lakshmi-kothapalli.netlify.app/
