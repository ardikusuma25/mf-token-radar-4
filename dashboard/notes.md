# Tokenless Ledger (ledger-4) — reading notes

Part of the dashboard source on purpose: the page renders the board, these
notes state what it claims and where the claims are weak. If screenshots
and this text ever disagree, the screenshots and app.js are the entry.

## The question

Which protocols still have no token, what would a launch be worth, and is
farming one worth a farmer's hours? Three questions, three answers, kept
separate: implied value ranks launches, launch odds price the wait, the
farm verdict prices the work. The largest implied launch is not the best
farm, because size dilutes a farmer's pro-rata share.

## The ledger (758 = 198 + 416 + 144)

- **198 ranked pre-token.** No symbol, no CoinGecko id, no positive market
  cap, not a derivative. Watchlist covered 40/40, badged on the board.
- **416 token already trading.** A symbol, a CoinGecko id, or a positive
  market cap — any one counts. Product rows carry a symbol while their
  market cap is blank; a board reading only market cap ranks traded
  tokens as "pre-token". This board does not.
- **144 set aside with reasons.** Tokenless derivatives and venues:
  exchanges, liquid staking, bridges, versioned redeployments, wrapped
  products — grouped with examples on the page, arguable name by name.

## Value model

Huber log-log size curve (scale 2.0 MAD) on the 92 priced non-derivative
peers: log10(mcap) = 3.70 + 0.422·log10(TVL) − 0.242·clamped 7d. Slope
below 1 is the size discount in the data. Median miss on peers the fit
never saw: x3.17 five-fold blind, x2.22 walk-forward. Age, chain count,
category, splines, kNN peer medians and shuffled placebos were all tried
and all lost one of the two blind tests; the terms court prints them.

## Launch odds, conditional (ledger-4)

Logistic regression, ridge 0.5, on all **525 peers** outside the
derivative categories — undated included — for F(age) = P(token
recorded by that age): age, log age, log TVL, 7-day change, chains,
category group, interactions, an undated flag, age/size splines,
name-shape terms. Blind AUC **0.810** / Brier **0.173**;
walk-forward **0.739** / **0.192**. Calibration on blind
predictions: the 80-100% bin (n=176) predicted 90.7% and recorded
88.1%; cohort token rates rise 27% (0-6mo) to 64% (2-3y) to 88%
(3y+), and undated peers record a token 90.3% of the time.

The board does not print F(age). It prints the conditional
12-month odds (F(age+1) − F(age)) / (1 − F(age)): the chance of
launching within a year given none yet. Ledger-3 printed F itself,
so old tokenless names showed 92-97% odds for an event that had
already not happened. Conditional odds peak at 2-3 years tokenless
and fall after; every detail view shows both numbers as a receipt.

## The top of the board

| # | Protocol | TVL | 12m odds | Implied | Verdict |
|---|----------|-----|----------|---------|---------|
| 1 | Veda | $1,563M | 46% | $18.8M | Skip |
| 2 | Defi Saver Asset Management | $276M | 83% | $18.7M | Skip |
| 3 | Lightning Network | $218M | 83% | $15.1M | Skip |
| 4 | Steakhouse Financial | $2,754M | 29% | $14.0M | Skip |
| 5 | b14g | $174M | 62% | $12.7M | Skip |
| 6 | USDD | $1,056M | 38% | $12.5M | Skip |
| 7 | BitFi Basis | $215M | 59% | $10.7M | Skip |
| 8 | Symbiotic | $254M | 52% | $10.4M | Skip |
| 9 | CIAN Yield Layer | $280M | 59% | $10.2M | Skip |
| 10 | Plume Vaults | $212M | 59% | $9.8M | Skip |

Every top-ten verdict is Skip at the default profile ($10,000
capital, 5% drop share, six months): the largest launches dilute a
$10,000 farmer to a rounding error. The sliders re-price all 198
verdicts live.

## Where farming pays

7 Farm, 34 Marginal, 157 Skip. Best net per hour: Nucleus $75
(#55, break-even 1.0% drop share), Kava Mint $44, Abstract $40,
Set Protocol $37, Vesu $31, Anemoy Capital $31 (#14), BTCFi CDP
$29. Mid-sized, older, high-odds protocols where a farmer's capital
is still a visible slice of TVL.

## Farm plans and economics

Each row carries a ten-step plan for its category and cheapest chain,
with dollar cost, minutes and transactions per step: one honest wallet,
official bridge entry, a core position held for months, breadth across
features and at least five distinct contracts, six active months of
fortnightly cadence instead of a 48-hour burst, holding over churn,
community presence, records, a monthly check of the four gates
(activity minimums, snapshot, registration, sybil filter), and a dated
review-and-exit step. Expected drop = drop share × if-launch value ×
odds, pro-rata against the active-farmer quarter of TVL, minus plan gas
and 4.5% T-bill carry. Farm means ≥ $25/hour expected. Points are a
promise, never a holding; no step assumes a launch date.

## How to check this entry in two minutes

1. Masthead: lanes sum to 758, watchlist 40/40, browser re-fits both
   models from the embedded peers and verifies the board checksum live.
2. Cover: the answer, top ten, evidence table, farm shortlist.
3. Board: search, filter by category/verdict/watchlist, sort six ways,
   move the sliders, export CSV. Deep link `#view=farm` opens the Farm
   filter sorted by net per hour.
4. Any row: detail with size-curve scatter, nearest priced peers,
   itemised farm waterfall, break-even share, what-moves-it
   counterfactuals, and the ten costed steps. Pin up to three rows to
   compare side by side at the same slider profile.
5. Ledger and method: every excluded protocol by reason, terms court,
   cohort and calibration tables, limitations.

## Limitations

Odds are a conditional 12-month launch chance read off peers, not a
promise; the transform assumes the peer age curve is a launch clock. The snapshot is one frozen day (2026-11-14); 7-day change is
weather, not climate. Farm economics assume a pro-rata drop; real
allocations use points, caps and discretion this page cannot see, which
is why break-even shares sit next to every verdict.
