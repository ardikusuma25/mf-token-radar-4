# Tokenless Ledger — a token launch radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/ardikusuma25/mf-token-radar-4/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/ardikusuma25/mf-token-radar-4/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

An entry for the make.fun **Token Radar** bounty. It reads the sealed
snapshot of 758 protocols and answers three questions separately: which
protocols still have no token, what a launch would be worth, and whether
farming one pays for a farmer's hours. The largest implied launch is not
the best farm — size dilutes a farmer's pro-rata share — and the board
prices both so the gap is visible.

**The ledger.** Every protocol lands in exactly one lane:
198 ranked pre-token (watchlist 40/40 covered) + 416 whose token already
trades (a symbol, a CoinGecko id, or a positive market cap — any one
counts) + 144 tokenless derivatives set aside with written reasons
(bridges, liquid staking, exchanges, versioned redeployments, wrapped
products). 198 + 416 + 144 = 758.

**The model**, fitted from the snapshot at runtime, nothing hardcoded
per protocol:

- **If-launch value**: Huber log-log size curve (scale 2.0 MAD) on the
  92 priced non-derivative peers, log10(mcap) on log10(TVL) plus clamped
  7-day change. Slope about 0.42 — value grows slower than TVL. Blind
  miss x3.17, walk-forward x2.22.
- **Launch odds** (ledger-4, conditional): logistic regression (ridge
  0.5) on all 525 peers outside the derivative categories, undated
  included, for F(age) = P(token recorded by that age). Blind AUC
  0.810 / Brier 0.173, walk-forward AUC 0.739 / Brier 0.192; the
  80-100% calibration bin predicted 90.7% and recorded 88.1%. The
  board prints (F(age+1) - F(age)) / (1 - F(age)) — launch within
  12 months given none yet — so old tokenless names are discounted.
  The 72 undated peers record a token 90.3% of the time.
- **Implied value** = if-launch value x conditional 12-month odds, with a P25-P75 band
  from blind-fold residuals and a bootstrap rank range from 240 refits.
- **Terms court**: every term had to improve two blind tests (five-fold
  and walk-forward). Age and category in the value model, and shuffled
  placebos, were rejected and are printed as rejected.
- **Farm verdicts**: expected drop (drop share of if-launch value,
  odds-weighted, pro-rata against the active-farmer quarter of TVL)
  minus plan gas and T-bill carry, per hour of the plan's stated time.
  Ten costed steps per protocol, written for its category and chain,
  built for the four eligibility gates: activity, snapshot,
  registration, sybil filter.
  Dashboard sliders re-price all 198 verdicts live; pin up to three
  protocols to compare side by side, or export the board as CSV.
- **Self-check**: the dashboard re-fits both models in the browser from
  the peer rows embedded in `data.js` and verifies the board checksum
  in its masthead.

## Running it

Node 22, standard library only, no network:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and
`dossier.json` into the output directory. Two runs write identical bytes.

## Layout

- `main.ts` — entry point; reads the snapshot, writes every output.
- `lib/model.ts` — lanes, fits, terms court, bootstrap, farm plans.
- `dashboard/` — the static page (index.html, app.css, app.js, notes.md).
- `screenshots/` — cover, board, detail and filtered views.
- `vendor/makefun-board.ts` — the kit's dossier library, copied as-is.

MIT licensed; see LICENSE.
