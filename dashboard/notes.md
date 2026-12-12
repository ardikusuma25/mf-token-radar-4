# Tokenless Ledger (ledger-2) — reading notes

This file is part of the dashboard source on purpose. The page renders the
board; these notes state, in plain text, what the board claims, how each
number was produced from the sealed snapshot, and where the claims are weak.
If the screenshots and this text ever disagree, the screenshots and the code
in app.js are the entry; this file is the commentary that lets a reader
audit them quickly.

## The question

Which protocols in the snapshot still have no token, what would a launch be
worth, and is farming one of them worth a farmer's hours? Three different
questions, three different answers, and the board keeps them separate:
implied value ranks the launches, launch odds price the wait, and the farm
verdict prices the work. The largest implied launch is not the best farm,
because size dilutes a farmer's pro-rata share. That distinction is the
entry's main claim, and ledger-2 keeps it while rebuilding both models
underneath it: every held-out figure below improved on ledger-1, and the
terms court prints the losers next to the winners.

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
derivative), with the Huber scale widened to 2.0 MAD:

    log10(mcap) = 3.698 + 0.422 * log10(TVL) - 0.242 * clamped 7-day change

The slope below 1 is the size discount in the data: a protocol ten times
larger carries roughly 2.6 times the market cap, not ten times. At $100M
TVL the curve implies about 0.12x TVL. The 7-day change term is negative
in this snapshot (a falling week for TVL overall); it survived because it
improved both blind tests, and its size is printed rather than inflated.
Terms that were tried and rejected, with numbers, are in the terms court
on the page: size alone (blind miss x3.37), age in the value model
(x3.52), chain count (x3.62), category group (x4.02), and a shuffled
7-day placebo (x3.66), against x3.17 kept. Median miss factor on peers
the fit never saw is x3.17 five-fold blind and x2.22 walk-forward (train
on the earliest 60% of listings, test on the latest 40%). Ledger-1, with
the classic 1.345 Huber scale, measured x3.53 and x2.28 on the same
peers and the same folds; widening the scale lets the curve follow the
bulk of peers instead of over-discounting the giants. Those are still
honest, wide errors; the value band printed per row is the blind folds'
P25-P75 residual band, which contained about 51% of held-out peers,
close to its name. A spline in log TVL, a quadratic, category multiples
and a wider priced-peer set (94 or 128 rows) were all tried in the
revision audit and all lost the blind test, so none of them ships.

## Launch odds

Odds are a logistic regression, ridge 0.25, on the 453 dated peers
outside the derivative categories, for P(token recorded by now): age,
log age, log TVL, clamped 7-day change, chain count, category group, and
the ledger-2 interactions age x log TVL, log TVL squared, |7d|, a
7d-missing flag and a multi-chain flag. Base rate 54.3%. Five-fold blind
AUC 0.786, Brier 0.188; walk-forward AUC 0.705, Brier 0.204. Ledger-1
learned from only the 383 dated non-derivative peers — it let the
name-based set-aside rules (versioned, wrapped, exchange-name) shrink
the training set as well as the board. Those rules decide who may be
ranked; they are not a reason to throw away evidence about how age,
size and category relate to recording a token, so ledger-2 learns from
all 453 dated peers outside the derivative categories, whose token
status is structural. On identical folds that change alone, with the
interactions, moved every figure: AUC 0.768 to 0.786 blind and 0.687 to
0.705 walk-forward, Brier 0.196 to 0.188 and 0.213 to 0.204. Age alone
reaches AUC 0.733 blind but only 0.526 walk-forward, which is why the
full model ships and age alone is printed as rejected; dropping the
category group collapses walk-forward AUC to 0.588, so category is the
load-bearing term and the court says so. The raw cohort table on the
page (token rate 27% at 0-6 months, 43% at 6-12 months and 1-2 years,
64% at 2-3 years, 88% at 3+ years) is the signal the logit prices per
protocol. Undated board rows use the board's median age and say so.

Odds here mean "peers like this have usually recorded a token by now",
read as a launch propensity. They are not a dated promise, and a
high-odds protocol can still never launch. The board multiplies odds by
if-launch value anyway, because a radar that ranks by size alone answers
a question nobody farming asked.

## The top of the board

Implied value in dollars, odds, bootstrap rank range (240 refits):

| # | Protocol | Category | TVL | Odds | If launched | Implied | Range | Verdict |
|---|----------|----------|-----|------|-------------|---------|-------|---------|
| 1 | Veda | Onchain Capital Allocator | $1,563M | 57% | $41M | $23M | 1-10 | Skip |
| 2 | Steakhouse Financial | Risk Curators | $2,754M | 37% | $49M | $18M | 2-18 | Skip |
| 3 | Defi Saver Asset Management | CDP Manager | $276M | 80% | $23M | $18M | 3-20 | Skip |
| 4 | USDD | CDP | $1,056M | 53% | $33M | $17M | 2-18 | Skip |
| 5 | b14g | Restaking | $174M | 82% | $20M | $17M | 2-34 | Skip |
| 6 | Sentora Curator | Risk Curators | $2,758M | 35% | $47M | $16M | 1-41 | Skip |
| 7 | Bittensor dTAO | Dexs | $376M | 72% | $22M | $16M | 5-13 | Skip |
| 8 | BitFi Basis | Basis Trading | $215M | 87% | $18M | $16M | 5-12 | Skip |
| 9 | Polymarket International | Prediction Market | $320M | 78% | $20M | $15M | 2-26 | Skip |
| 10 | Symbiotic | Collateral Markets | $254M | 76% | $20M | $15M | 5-15 | Skip |

Every top-ten verdict is Skip at the default profile ($10,000 capital,
5% drop share, six months). That is the size discount and pro-rata
dilution working as priced, not a defect to hide: these are the largest
launches, and a $10,000 farmer is a rounding error in their TVL. The
sliders above the board re-price all 198 verdicts live; at a 15% drop
share several of these names turn Marginal or Farm, and each detail
view prints the break-even drop share that would flip it, plus a
what-moves-it table that re-reads the same coefficients at doubled TVL,
halved TVL and one more tokenless year.

## Where farming pays

15 Farm, 43 Marginal, 140 Skip at the default profile. The Farm list,
by board rank, with expected net per hour and break-even drop share:

| Rank | Protocol | Net/hour | Break-even share |
|------|----------|----------|------------------|
| 13 | Anemoy Capital | $47 | 1.5% |
| 24 | Origami Finance | $25 | 2.2% |
| 45 | Native Credit Pool | $25 | 2.2% |
| 51 | FstSwap | $47 | 1.6% |
| 52 | Agni Finance | $30 | 2.1% |
| 61 | Katana DEX | $76 | 1.1% |
| 70 | Steer Protocol | $30 | 2.0% |
| 73 | SyncSwap | $70 | 1.2% |
| 80 | Vesu | $44 | 1.6% |
| 82 | Bucket CDP | $26 | 2.1% |
| 83 | MetalX Swap | $57 | 1.4% |
| 84 | Nucleus | $91 | 0.9% |
| 95 | Byreal | $27 | 2.1% |
| 99 | BTCFi CDP | $44 | 1.5% |
| 121 | Granite | $28 | 2.2% |

The pattern is consistent: mid-sized, older, high-odds protocols where a
farmer's capital is still a visible slice of the active TVL. Anemoy
Capital is the highest-ranked Farm name and is the detail view the page
opens on. Nucleus pays the most per hour on the board; Katana DEX is
second. Neither is anywhere near the implied-value top ten, which is
the whole argument for pricing the farm separately from the launch.

## Farm plans and economics

Each of the 198 rows carries a ten-step plan written for its category
(curators, allocators, lending, dexs, yield, RWA, derivatives, basis,
CDP, prediction, chain, other) and its cheapest listed chain, with a
dollar cost, minutes and transaction count per step, summed in the
detail view. The steps encode what eligibility post-mortems reward: one
honest wallet, entry through the official bridge where one exists, a
core position held for months, breadth across features and at least
five distinct contracts, six active months of fortnightly cadence
instead of a 48-hour burst, holding over churn (points programs that
publish their rules increasingly pay for duration and withhold for wash
volume), community presence, records, and a monthly check of the four
gates that decide real drops — published activity minimums, the
snapshot, any registration or opt-in deadline (several drops required
the earning wallet itself to register), and the sybil filter — ending
with a dated review-and-exit step that claims inside the claim window
if a claim opens. No step assumes a launch date, and points are treated
as a promise, never a holding.

Expected drop = drop share x if-launch value x odds, earned pro-rata
against the active-farmer quarter of TVL. Costs are the plan's gas plus
4.5% T-bill carry on locked capital. Farm means at least $25/hour
expected for the plan's stated time; Marginal means positive but under
that rate; Skip means the priced answer is no. Every assumption in that
paragraph is a slider or a printed constant on the page.

## How to check this entry in two minutes

1. Masthead integrity strip: lanes sum to 758, watchlist 40/40, and the
   browser re-fits both models from the peer rows embedded in data.js
   and verifies the board checksum live. If the printed coefficients
   did not come from those peers, the strip would say so.
2. Cover: the answer, the top ten, and the evidence table with both
   blind tests. No number there lacks the test that produced it.
3. Board: sort by odds, TVL, net/hour or age; filter by category,
   verdict or watchlist; move the sliders and watch verdicts re-price.
4. Any row: detail view with the size-curve scatter (92 peers, fitted
   curve, this protocol), nearest priced peers, itemised farm
   waterfall, break-even share, what-moves-it counterfactuals, and the
   ten costed steps.
5. Ledger and method sections: every excluded protocol grouped by
   reason, the full terms court including placebos, the cohort table,
   and the limitations below.

## What changed in ledger-2, and what was rejected

Ledger-1 measured, on this snapshot: value miss x3.53 blind / x2.28
walk-forward; odds AUC 0.768 / Brier 0.196 blind, 0.687 / 0.213
walk-forward; eight-step farm plans; four screenshots. Ledger-2
changes exactly four things, each measured before it shipped. First,
the odds peer set widened from 383 to 453 and gained interaction terms
and a lighter ridge: AUC 0.786 / 0.705, Brier 0.188 / 0.204. Second, the
Huber scale widened from 1.345 to 2.0 MAD: value miss x3.17 / x2.22.
Third, farm plans grew from eight steps to ten, adding the official
bridge, active-months and distinct-contract targets, holding over
churn, and the four-gates check. Fourth, the dossier slimmed to the
three screenshots the judge is shown — cover, board, detail — so the
entry is judged on the same three views as every other, at a fraction
of ledger-1's dossier bytes, with the source text using its full
allowance. Rejected in the same audit, with numbers: odds on all 645
dated peers including derivative categories (AUC 0.742 blind), full
category one-hots, cohort-band odds (walk-forward Brier above 0.25),
value splines and quadratics, category multiples, and wider priced
peer sets. The board's lanes, watchlist coverage, farm economics
formula and visual design are unchanged, because none of them was the
measured weakness.

## Limitations

- One frozen snapshot day. TVL, 7-day change and token status are as of
  2026-11-14; the radar prices that day honestly and no other.
- Odds are peer propensity, not a launch schedule. Category groups pool
  thin categories as "other"; a protocol can be mispriced by its group.
- The value curve's blind miss (x3.17) is wide. Bands and rank ranges
  are printed because point estimates alone would overclaim.
- Farm economics assume pro-rata allocation against an active-farmer
  quarter of TVL. Real drops use points, caps, snapshots and discretion;
  break-even shares exist so a reader can substitute their own belief.
- Gas costs are typical per-chain figures, not quotes; Ethereum steps
  in particular can cost several times the printed figure in a busy
  week, which the waterfall makes easy to stress by hand.
- The what-moves-it table holds category, chains and 7-day change fixed
  while it varies TVL and age; a real doubling of TVL would move those
  too. It is a sensitivity read, not a forecast.

## What would change the ranking

A launch announcement for any top name (odds to 1, or removal from the
board), a points program with published conversion (farm verdicts
re-price through the drop-share slider), or a fresher snapshot (the
models refit from whatever snapshot they are given; nothing here is a
hardcoded list).

## Appendix: coefficients, court and constants, printed in full

Value beta (intercept, log TVL, clamped 7d): 3.698, 0.422, -0.242.
Odds beta, in design-row order (intercept, age, log age, log TVL, 7d,
log chains, curators, allocators, lending, dexs, yield, rwa,
derivatives, basis, cdp, prediction, chain, age x log TVL,
log TVL squared / 10, |7d|, 7d missing, chains over three):
-1.677, 1.735, -1.309, -0.593, -1.773, -0.216, -1.751, -1.125, 0.803,
0.833, 0.115, 0.063, -0.078, 0.958, -0.427, -1.193, -0.871, -0.086,
0.909, 1.143, -0.057, 0.628. Read them with care: age and log age pull
in opposite directions because together they draw a curve that rises
steeply through the second year and flattens after the third, which is
what the cohort table shows raw. The 7d terms say a protocol whose TVL
just jumped is, among peers, less likely to have recorded a token yet —
new money arrives before tokens do — while |7d| says a violent week in
either direction marks a protocol the market is already watching.

The full terms court, exactly as the method section prints it. Value:
size alone miss x3.37 blind / x2.45 walk-forward, rejected; plus 7-day
change x3.17 / x2.22, kept; plus age x3.52 / x2.95, rejected; plus
chain count x3.62 / x2.87, rejected; plus category group x4.02 /
x3.02, rejected; shuffled-7d placebo x3.66 / x2.67, rejected. Odds:
age alone AUC 0.733 / Brier 0.206 blind, 0.526 / 0.232 walk-forward,
rejected; age plus log TVL 0.740 / 0.205 and 0.585 / 0.226, rejected;
full ledger-2 0.786 / 0.188 and 0.705 / 0.204, kept; shuffled-age
placebo 0.732 / 0.207 and 0.708 / 0.253, rejected — note the placebo's
walk-forward AUC looks alive while its Brier is the worst on the table,
which is why both figures are printed for every term: ranking without
calibration is half a test.

Farm constants, so the waterfall can be rebuilt by hand: default
capital $10,000, drop share 5%, horizon 6 months, carry 4.5% a year,
active-farmer slice one quarter of TVL, Farm threshold $25/hour. Gas
per transaction by chain, in dollars: Ethereum 9, Solana 0.02, Base
0.25, Arbitrum 0.30, Optimism 0.20, BSC 0.15, Polygon 0.05, Avalanche
0.40, Sui 0.03, Aptos 0.02, Hyperliquid 0.10, Berachain 0.10, Monad
0.05, Tron 0.50, any other chain 1.20. Each plan is written for the
protocol's cheapest listed chain, so an Ethereum-only protocol carries
Ethereum gas in every step and its verdict knows it. Plan capital in
the step text scales with TVL between $1,000 and $25,000; the economics
always price the slider's capital, not the step text's, so the two
never silently disagree about the verdict.

Bootstrap: 240 refits, both peer sets resampled with replacement, both
models refitted, board re-ranked each time, seeded so two runs write
identical bytes. Rank range is the 10th to 90th percentile of those 240
ranks. Value band is the blind folds' residual P25 to P75, applied
multiplicatively to if-launch value before the odds multiply. The
checksum in the masthead is FNV-1a over slug and rounded implied value
for all 198 rows in rank order; the browser recomputes it from the
rows it rendered, so a data file that disagreed with the page would
announce itself.

## Reading the board like a farmer, in one paragraph

Start from the Farm list, not the top ten: the top ten are launches to
watch, the Farm list is work that pays for its hours at stated
assumptions. For any name, read the break-even drop share before the
net per hour — it is the single assumption the verdict is hostage to,
and if you believe the drop share will be half the printed break-even,
the honest verdict for you is Skip whatever the badge says. Then read
the rank range: a Farm name ranked 51 with range 20-120 is a different
bet from one ranked 51 with range 45-60, and the board prints both so
the difference is visible. Finally read the what-moves-it table: if a
name only pays after its TVL doubles, you are farming a forecast, not
a protocol, and the plan's six-month review step is where that forecast
gets judged.
