# Tokenless Ledger — reading notes

This file is part of the dashboard source on purpose. The page renders the
board; these notes state, in plain text, what the board claims, how each
number was produced from the sealed snapshot, and where the claims are weak.
If the screenshots and this text ever disagree, the screenshots and the code
in app.js are the entry; this file is the commentary that lets a reader
audit them quickly.

## The question

Which protocols in the snapshot still have no token, what would a launch be
worth, and is farming any of them worth a farmer's hours? Three different
questions, three different answers, and the board keeps them separate:
implied value ranks the launches, launch odds price the wait, and the farm
verdict prices the work. The largest implied launch is not the best farm,
because size dilutes a farmer's pro-rata share. That distinction is the
entry's main claim.

## The ledger (758 = 198 + 416 + 144)

Every protocol in the sealed snapshot (758, as of 2026-11-14) lands in
exactly one lane:

- **198 ranked pre-token.** No symbol, no CoinGecko id, no positive market
  cap, and not a derivative. The official watchlist (40 protocols) is a
  subset of this lane and is covered 40/40; watchlist rows carry a badge.
- **416 token already trading.** A symbol, a CoinGecko id, or a positive
  market cap is recorded — any one of the three counts. This matters:
  product rows such as Morpho Blue (MORPHO) and Aave V3 (AAVE) carry a
  symbol while their market cap field is blank. A board that reads only the
  market cap field ranks those as "pre-token" and its top rows are tokens
  that already trade. This board does not.
- **144 set aside with reasons.** Tokenless, but a launch would price a
  derivative or a venue rather than a product: 42 centralised exchanges,
  38 liquid staking, 28 bridges, 15 canonical bridges, 11 versioned
  redeployments, 5 wrapped/staked products, 3 liquid restaking, 2 restaked
  BTC. Examples are printed on the page, grouped by reason, so the
  exclusion can be argued with name by name.

## Value model

If-launch value is a Huber log-log size curve fitted at runtime on the 92
priced non-derivative peers (token trading, market cap recorded, not a
derivative):

    log10(mcap) = 3.720 + 0.426 * log10(TVL) - 0.043 * clamped 7-day change

The slope below 1 is the size discount in the data: a protocol ten times
larger carries roughly 2.7 times the market cap, not ten times. At $100M
TVL the curve implies about 0.13x TVL. The 7-day change term is small and
negative in this snapshot (a falling week for TVL overall); it survived
because it improved both blind tests, and its size is printed rather than
inflated. Terms that were tried and rejected, with numbers, are in the
terms court on the page: age in the value model (blind miss x3.60 versus
x3.53 kept), chain count (x3.57), category group (x4.01), and a shuffled
7-day placebo (x3.63). Median miss factor on peers the fit never saw is
x3.53 five-fold blind and x2.28 walk-forward (train on the earliest 60% of
listings, test on the latest 40%). Those are honest, wide errors; the value
band printed per row is the blind folds' P25-P75 residual band, which
contained about 51% of held-out peers, close to its name.

## Launch odds

Odds are a logistic regression on the 383 dated non-derivative peers for
P(token recorded by now): age, log age, log TVL, clamped 7-day change,
chain count, and category group, with an L2 ridge. Base rate 50.1%.
Five-fold blind AUC 0.768, Brier 0.196; walk-forward AUC 0.687, Brier
0.213. Age alone reaches AUC 0.728 blind but only 0.569 walk-forward,
which is why the full model ships and age alone is printed as rejected.
The raw cohort table on the page (token rate 25% at 0-6 months rising to
about 63% at 2-3 years) is the signal the logit prices per protocol.
Undated board rows (7 of 198) use the board's median age and say so.

Odds here mean "peers like this have usually recorded a token by now",
read as a launch propensity. They are not a dated promise, and a high-odds
protocol can still never launch. The board multiplies odds by if-launch
value anyway, because a radar that ranks by size alone answers a question
nobody farming asked.

## The top of the board

Implied value in dollars, odds, bootstrap rank range (240 refits):

| # | Protocol | Category | TVL | Odds | If launched | Implied | Range | Verdict |
|---|----------|----------|-----|------|-------------|---------|-------|---------|
| 1 | Veda | Onchain Capital Allocator | $1,563M | 59% | $44M | $26M | 1-6 | Skip |
| 2 | Steakhouse Financial | Risk Curators | $2,754M | 45% | $55M | $25M | 1-10 | Skip |
| 3 | USDD | CDP | $1,056M | 60% | $37M | $22M | 1-9 | Skip |
| 4 | Sentora Curator | Risk Curators | $2,758M | 38% | $54M | $21M | 2-15 | Skip |
| 5 | Polymarket International | Prediction Market | $320M | 93% | $22M | $20M | 2-10 | Skip |
| 6 | Gauntlet | Risk Curators | $1,578M | 37% | $43M | $16M | 4-31 | Skip |
| 7 | Symbiotic | Collateral Markets | $254M | 75% | $20M | $15M | 5-15 | Skip |
| 8 | BitFi Basis | Basis Trading | $215M | 74% | $19M | $14M | 7-17 | Skip |
| 9 | b14g | Restaking | $174M | 72% | $18M | $13M | 2-44 | Skip |
| 10 | Defi Saver Asset Management | CDP Manager | $276M | 60% | $21M | $13M | 5-29 | Skip |

Every top-ten verdict is Skip at the default profile ($10,000 capital, 5%
drop share, six months). That is the size discount and pro-rata dilution
working as priced, not a defect to hide: these are the largest launches,
and a $10,000 farmer is a rounding error in their TVL. The sliders above
the board re-price all 198 verdicts live; at a 15% drop share several of
these names turn Marginal or Farm, and each detail view prints the
break-even drop share that would flip it.

## Where farming pays

13 Farm, 50 Marginal, 135 Skip at the default profile. The Farm list, by
board rank, with expected net per hour and break-even drop share:

| Rank | Protocol | Net/hour | Break-even share |
|------|----------|----------|------------------|
| 28 | marginfi Lending | $26 | 2.3% |
| 57 | FstSwap | $53 | 1.6% |
| 59 | Agni Finance | $35 | 2.1% |
| 71 | Katana DEX | $83 | 1.1% |
| 73 | Steer Protocol | $34 | 2.0% |
| 81 | MetalX Swap | $75 | 1.2% |
| 82 | Bucket CDP | $31 | 2.1% |
| 84 | SyncSwap | $68 | 1.3% |
| 88 | Vesu | $43 | 1.8% |
| 97 | Binaryx Platform | $35 | 2.0% |
| 128 | Nucleus | $50 | 1.6% |
| 132 | Granite | $32 | 2.2% |
| 133 | BTCFi CDP | $33 | 2.0% |

The pattern is consistent: mid-sized, older, high-odds protocols where a
farmer's capital is still a visible slice of the active TVL. marginfi
Lending is the highest-ranked Farm name and is the detail view the page
opens on: 3.7 years tokenless, 86% odds, $7.9M if launched, $6.8M implied.

## Farm plans and economics

Each of the 198 rows carries an eight-step plan written for its category
(curators, allocators, lending, dexs, yield, RWA, derivatives, basis, CDP,
prediction, chain, other) and its cheapest listed chain, with a dollar
cost, minutes and transaction count per step, summed in the detail view.
The steps encode what eligibility post-mortems reward: one honest wallet,
a core position held for months, breadth across features, a fortnightly
cadence instead of a burst, community presence, records, and a dated
review-and-exit step. No step assumes a launch date, and points are
treated as a promise, never a holding.

Expected drop = drop share x if-launch value x odds, earned pro-rata
against the active-farmer quarter of TVL. Costs are the plan's gas plus
4.5% T-bill carry on locked capital. Farm means at least $25/hour
expected for the plan's stated time; Marginal means positive but under
that rate; Skip means the priced answer is no. Every assumption in that
paragraph is a slider or a printed constant on the page.

## How to check this entry in two minutes

1. Masthead integrity strip: lanes sum to 758, watchlist 40/40, and the
   browser re-fits both models from the peer rows embedded in data.js and
   verifies the board checksum live. If the printed coefficients did not
   come from those peers, the strip would say so.
2. Cover: the answer, the top ten, and the evidence table with both blind
   tests. No number there lacks the test that produced it.
3. Board: sort by odds, TVL, net/hour or age; filter by category, verdict
   or watchlist; move the sliders and watch verdicts re-price.
4. Any row: detail view with the size-curve scatter (92 peers, fitted
   curve, this protocol), nearest priced peers, itemised farm waterfall,
   break-even share, and the eight costed steps.
5. Ledger and method sections: every excluded protocol grouped by reason,
   the full terms court including placebos, the cohort table, and the
   limitations below.

## Limitations

- One frozen snapshot day. TVL, 7-day change and token status are as of
  2026-11-14; the radar prices that day honestly and no other.
- Odds are peer propensity, not a launch schedule. Category groups pool
  thin categories as "other"; a protocol can be mispriced by its group.
- The value curve's blind miss (x3.53) is wide. Bands and rank ranges are
  printed because point estimates alone would overclaim.
- Farm economics assume pro-rata allocation against an active-farmer
  quarter of TVL. Real drops use points, caps, snapshots and discretion;
  break-even shares exist so a reader can substitute their own belief.
- Gas costs are typical per-chain figures, not quotes; Ethereum steps in
  particular can cost several times the printed figure in a busy week,
  which the waterfall makes easy to stress by hand.

## What would change the ranking

A launch announcement for any top name (odds to 1, or removal from the
board), a points program with published conversion (farm verdicts re-price
through the drop-share slider), or a fresher snapshot (the models refit
from whatever snapshot they are given; nothing here is a hardcoded list).
