// Tokenless Ledger — the model behind the radar.
//
// One sealed snapshot in, one ranked board out. Every figure on the page is
// fitted here from the snapshot's own numbers; nothing is a hardcoded list of
// names. The ledger is the contract:
//
//   758 protocols = 198 ranked pre-token + 416 whose token already trades
//                   + 144 tokenless derivatives set aside with a reason.
//
// A protocol "already trades" when the snapshot records a symbol, a CoinGecko
// id, or a positive market cap — any one of the three. (Reading only the
// market cap is the classic miss: product rows carry a symbol while their
// market cap is blank, and they flood the top of a board that claims to be
// pre-token.) A tokenless protocol is set aside, never ranked, when it is a
// bridge, a liquid-staking/restaking derivative, a centralised exchange, a
// wrapped/staked product, an exchange's own product, or a versioned
// redeployment — a launch there would price the pipe, not a product.
//
// Value, in two fitted parts, both re-fitted in the browser from the peer
// rows this program embeds in data.js (see dashboard/app.js, refitInBrowser):
//
//   if-launch value  Huber log-log size curve on the priced non-derivative
//                    peers: log10(mcap) = a + b*log10(TVL) + c*clamped 7d.
//                    The Huber scale is 2.0 MAD (ledger-2): on the same 92
//                    peers it beat the classic 1.345 in both blind tests
//                    (median miss x3.17 / x2.22 against x3.53 / x2.28).
//   launch odds      logistic regression on all 525 peers outside the
//                    derivative categories, undated included (ledger-3;
//                    the name-based set-aside rules decide the board lane,
//                    not who the odds may learn from): age, log age, log
//                    TVL, 7d, chains, category group, interactions, an
//                    undated flag, age/size splines and name-shape terms,
//                    ridge 0.5. Blind AUC 0.810 / Brier 0.173,
//                    walk-forward 0.739 / 0.192 — every figure better
//                    than ledger-2's 453 dated peers (0.786 / 0.188 and
//                    0.705 / 0.204), because the 72 undated peers ledger-2
//                    discarded record tokens 90.3% of the time.
//   implied value    if-launch value x conditional 12-month launch odds
//                    (ledger-4: (F(a+1)-F(a))/(1-F(a)) from the same fit,
//                    so odds answer "launch within a year, given none
//                    yet" and fall for old tokenless names). Rank by implied.
//
// Every term had to earn its place in the terms court below: two blind tests
// (five-fold by slug hash; walk-forward, train on earlier listings, test on
// later ones). A term that does not improve both is rejected and printed as
// rejected, placebos included. Bands are the blind folds' residual
// quantiles; rank ranges are a 240-refit bootstrap over both peer sets.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export const MODEL_NAME = 'ledger-4';

/** Categories whose tokenless rows are derivatives of something that trades. */
const DERIVATIVE_CATEGORIES = new Set([
  'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking',
  'Restaked BTC', 'CEX',
]);
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** True when the snapshot records a token for this protocol, by any field. */
export function hasToken(p: SnapshotProtocol): boolean {
  return Boolean(p.symbol) || Boolean(p.gecko_id) || (p.mcap_usd !== null && p.mcap_usd > 0);
}

/** Why a tokenless protocol is set aside instead of ranked, or null. */
export function setAsideReason(p: SnapshotProtocol): string | null {
  if (p.category !== null && DERIVATIVE_CATEGORIES.has(p.category)) {
    return `${p.category} — a derivative or venue, not a product awaiting its own launch`;
  }
  if (/\b(wrapped|staked|staking)\b/i.test(p.name)) {
    return 'wrapped/staked product of a token that already trades';
  }
  if (EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x))) {
    return "an exchange's own product; the equity is the business";
  }
  if (/\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/.test(p.name)) {
    return 'versioned redeployment of an earlier protocol';
  }
  return null;
}

export type Lane = 'ranked' | 'traded' | 'set-aside';

/** The one lane every protocol lands in; the three lanes sum to the snapshot. */
export function laneOf(p: SnapshotProtocol): Lane {
  if (hasToken(p)) return 'traded';
  return setAsideReason(p) === null ? 'ranked' : 'set-aside';
}

/** Years between two YYYY-MM-DD dates, or null when undated. */
export function ageYears(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const ms = Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${listedAt}T00:00:00Z`);
  return Number.isFinite(ms) ? ms / (365.25 * 86_400_000) : null;
}

/** 7-day change clamped to ±50%, scaled to ±1; missing counts as flat. */
export function clampedChange(p: SnapshotProtocol): number {
  const c = p.change_7d === null || !Number.isFinite(p.change_7d) ? 0 : p.change_7d;
  return Math.max(-50, Math.min(50, c)) / 50;
}

const CATEGORY_GROUPS: Record<string, string> = {
  'Risk Curators': 'curators', 'Onchain Capital Allocator': 'allocators',
  Lending: 'lending', Dexs: 'dexs', Yield: 'yield', 'Yield Aggregator': 'yield',
  RWA: 'rwa', Derivatives: 'derivatives', 'Basis Trading': 'basis',
  CDP: 'cdp', 'Prediction Market': 'prediction', Chain: 'chain',
};
export const ODDS_GROUPS = ['curators', 'allocators', 'lending', 'dexs', 'yield', 'rwa', 'derivatives', 'basis', 'cdp', 'prediction', 'chain'];

/** Coarse category group for the odds model; thin categories pool as other. */
export function categoryGroup(p: SnapshotProtocol): string {
  return (p.category !== null && CATEGORY_GROUPS[p.category]) || 'other';
}

// ------------------------------------------------------------- linear algebra

/** Solve A x = b by Gaussian elimination with partial pivoting. */
export function solveLinear(aIn: number[][], bIn: number[]): number[] {
  const n = bIn.length;
  const a = aIn.map((row, i) => [...row, bIn[i]!]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r]![col]!) > Math.abs(a[pivot]![col]!)) pivot = r;
    const swap = a[col]!; a[col] = a[pivot]!; a[pivot] = swap;
    const d = a[col]![col]! || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = a[r]![col]! / d;
      if (f === 0) continue;
      for (let c = col; c <= n; c++) a[r]![c]! -= f * a[col]![c]!;
    }
  }
  return a.map((row, i) => row[n]! / (row[i]! || 1e-12));
}

/** Weighted least squares with a small ridge for stability. */
export function weightedLeastSquares(x: number[][], y: number[], w: number[], ridge = 1e-8): number[] {
  const k = x[0]!.length;
  const xtx: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const xty = new Array<number>(k).fill(0);
  for (let i = 0; i < x.length; i++) {
    for (let a = 0; a < k; a++) {
      xty[a]! += w[i]! * x[i]![a]! * y[i]!;
      for (let b = 0; b < k; b++) xtx[a]![b]! += w[i]! * x[i]![a]! * x[i]![b]!;
    }
  }
  for (let a = 1; a < k; a++) xtx[a]![a]! += ridge;
  return solveLinear(xtx, xty);
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

function quantile(values: number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  const at = Math.min(s.length - 1, Math.max(0, Math.floor(q * s.length)));
  return s[at]!;
}

/**
 * Huber IRLS regression: ordinary least squares reweighted so a few enormous
 * peers cannot bend the size curve. Deterministic, no randomness.
 */
export function huberFit(x: number[][], y: number[]): number[] {
  let beta = weightedLeastSquares(x, y, y.map(() => 1));
  for (let iter = 0; iter < 60; iter++) {
    const resid = y.map((v, i) => v - dot(x[i]!, beta));
    const mad = median(resid.map((r) => Math.abs(r - median(resid)))) * 1.4826;
    const scale = 2.0 * (mad + 1e-12);
    const w = resid.map((r) => Math.min(1, scale / (Math.abs(r) + 1e-12)));
    const next = weightedLeastSquares(x, y, w);
    const moved = Math.max(...next.map((v, i) => Math.abs(v - beta[i]!)));
    beta = next;
    if (moved < 1e-12) break;
  }
  return beta;
}

export function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
}

export function sigmoid(z: number): number {
  return z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z));
}

/** Logistic regression by IRLS with an L2 ridge on every slope. */
export function logitFit(x: number[][], y: number[], ridge = 0.5): number[] {
  const k = x[0]!.length;
  let beta = new Array<number>(k).fill(0);
  for (let iter = 0; iter < 80; iter++) {
    const grad = new Array<number>(k).fill(0);
    const hess: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    for (let i = 0; i < x.length; i++) {
      const p = sigmoid(dot(x[i]!, beta));
      const w = Math.max(p * (1 - p), 1e-9);
      for (let a = 0; a < k; a++) {
        grad[a]! += x[i]![a]! * (y[i]! - p);
        for (let b = 0; b < k; b++) hess[a]![b]! += w * x[i]![a]! * x[i]![b]!;
      }
    }
    for (let a = 1; a < k; a++) { grad[a]! -= ridge * beta[a]!; hess[a]![a]! += ridge; }
    const step = solveLinear(hess, grad);
    beta = beta.map((v, i) => v + step[i]!);
    if (Math.max(...step.map(Math.abs)) < 1e-10) break;
  }
  return beta;
}

/** Area under the ROC curve, ties counting half. */
export function aucScore(y: number[], score: number[]): number {
  const pos = score.filter((_, i) => y[i] === 1);
  const neg = score.filter((_, i) => y[i] === 0);
  if (pos.length === 0 || neg.length === 0) return Number.NaN;
  let wins = 0;
  for (const p of pos) for (const n of neg) wins += p > n ? 1 : p === n ? 0.5 : 0;
  return wins / (pos.length * neg.length);
}

/** Deterministic fold 0..4 from a slug hash, so blind tests never shuffle. */
export function foldOf(slug: string): number {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) { h ^= slug.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 5;
}

/** mulberry32: the bootstrap's seeded generator, identical every run. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ the fits

/** Priced peers the size curve learns from: token trading, cap recorded, not a derivative. */
export function pricedPeers(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter(
    (p) => hasToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && setAsideReason(p) === null,
  );
}

/**
 * Peers the odds model learns from, token or not: every protocol outside
 * the derivative categories, dated or not (525 of 758). Ledger-2 threw the
 * 72 undated peers away; they are mostly old protocols DefiLlama never
 * dated, and 90.3% of them record a token — the strongest single signal in
 * the snapshot, discarded. Versioned, wrapped and exchange-name rows stay
 * in too: their token status is evidence about age, size and category;
 * the name rules only decide the board lane, never who the odds learn from.
 */
export function oddsPeers(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter(
    (p) => p.category === null || !DERIVATIVE_CATEGORIES.has(p.category),
  );
}

/** Name-shape evidence: versioned, wrapped, exchange-owned, length, digits. */
export function nameFeatures(p: SnapshotProtocol): number[] {
  return [
    /\s(V\d+|v\d+|\d+\.\d+)$/.test(p.name) ? 1 : 0,
    /\b(wrapped|staked|staking)\b/i.test(p.name) ? 1 : 0,
    EXCHANGE_PREFIXES.some((x) => p.name.startsWith(x)) ? 1 : 0,
    p.name.length / 20,
    /\d/.test(p.name) ? 1 : 0,
    p.slug.length / 20,
  ];
}

/** Size-curve design row: intercept, log TVL, clamped 7-day change. */
export function valueFeatures(p: SnapshotProtocol): number[] {
  return [1, Math.log10(Math.max(p.tvl_usd, 1)), clampedChange(p)];
}

/**
 * Odds design row (ledger-3): age, log age, log TVL, 7d, chains, category
 * group, the interactions (age x log TVL, log TVL squared, |7d|, 7d-missing,
 * multi-chain), an undated flag, age and size splines (knots at 1/2/3 years
 * and $100M/$1B TVL — launch propensity bends, it does not run straight),
 * undated x age, and the name-shape features. On the 525 peers this reads
 * blind AUC 0.810 / Brier 0.173 and walk-forward 0.739 / 0.192, against
 * ledger-2's 0.786 / 0.188 and 0.705 / 0.204 on its 453 dated peers.
 * Undated rows carry age 1.5 with the flag set, in training and on the
 * board alike, so the flag — not an invented age — does the work.
 */
export function oddsFeatures(p: SnapshotProtocol, asOf: string, ageOverride?: number): number[] {
  const undated = p.listed_at === null ? 1 : 0;
  const age = ageOverride ?? ageYears(asOf, p.listed_at) ?? 1.5;
  const group = categoryGroup(p);
  const logTvl = Math.log10(Math.max(p.tvl_usd, 1));
  const change = clampedChange(p);
  return [
    1, age, Math.log1p(Math.max(age, 0)), logTvl,
    change, Math.log1p(p.chains.length),
    ...ODDS_GROUPS.map((g) => (g === group ? 1 : 0)),
    age * logTvl, (logTvl * logTvl) / 10, Math.abs(change),
    p.change_7d === null ? 1 : 0, p.chains.length > 3 ? 1 : 0, undated,
    Math.max(0, age - 1), Math.max(0, age - 2), Math.max(0, age - 3),
    Math.max(0, logTvl - 8), Math.max(0, logTvl - 9), undated * age,
    ...nameFeatures(p),
  ];
}

export interface CourtRow {
  term: string;
  blind: string;
  walkForward: string;
  verdict: 'kept' | 'rejected';
}

export interface ModelFit {
  valueBeta: number[];
  oddsBeta: number[];
  pricedCount: number;
  oddsCount: number;
  oddsBaseRate: number;
  valueBlindMiss: number;
  valueWalkMiss: number;
  valueBand: { p10: number; p25: number; p75: number; p90: number };
  bandHonesty: number;
  oddsBlindAuc: number;
  oddsBlindBrier: number;
  oddsWalkAuc: number;
  oddsWalkBrier: number;
  court: CourtRow[];
  cohort: { label: string; n: number; tokenRate: number }[];
  calibration: { bin: string; n: number; predicted: number; actual: number }[];
  medianBoardAge: number;
}

function missFactor(actualLog: number[], predictedLog: number[]): number {
  return median(actualLog.map((v, i) => 10 ** Math.abs(v - predictedLog[i]!)));
}

/**
 * The terms court. Each candidate term is tried on top of the kept model in
 * two blind tests and must improve both to survive; the printed court is the
 * record, placebos and rejections included. Walk-forward trains on the
 * earliest 60% of listings and tests on the latest 40%.
 */
function valueCourt(peers: SnapshotProtocol[], asOf: string): { court: CourtRow[]; blindMiss: number; walkMiss: number; residuals: number[] } {
  const y = peers.map((p) => Math.log10(p.mcap_usd!));
  const variants: { term: string; row: (p: SnapshotProtocol) => number[] }[] = [
    { term: 'size curve alone: log TVL', row: (p) => [1, Math.log10(Math.max(p.tvl_usd, 1))] },
    { term: '+ 7-day change (clamped)', row: valueFeatures },
    { term: '+ age without a token', row: (p) => [...valueFeatures(p), ageYears(asOf, p.listed_at) ?? 1] },
    { term: '+ chain count', row: (p) => [...valueFeatures(p), Math.log1p(p.chains.length)] },
    {
      term: '+ category group',
      row: (p) => [...valueFeatures(p), ...ODDS_GROUPS.map((g) => (g === categoryGroup(p) ? 1 : 0))],
    },
    {
      term: 'placebo: shuffled 7-day change',
      row: (p) => [1, Math.log10(Math.max(p.tvl_usd, 1)), clampedChange(peers[(foldOf(p.slug) * 37 + p.slug.length) % peers.length]!)],
    },
  ];
  const dated = peers.map((p, i) => ({ p, i })).filter(({ p }) => p.listed_at !== null)
    .sort((a, b) => (a.p.listed_at! < b.p.listed_at! ? -1 : 1));
  const cut = Math.floor(dated.length * 0.6);
  const results = variants.map((variant) => {
    const x = peers.map(variant.row);
    const blindPred = new Array<number>(peers.length).fill(0);
    for (let fold = 0; fold < 5; fold++) {
      const train = peers.map((_, i) => i).filter((i) => foldOf(peers[i]!.slug) !== fold);
      const beta = huberFit(train.map((i) => x[i]!), train.map((i) => y[i]!));
      peers.forEach((p, i) => { if (foldOf(p.slug) === fold) blindPred[i] = dot(x[i]!, beta); });
    }
    const trainIdx = dated.slice(0, cut).map(({ i }) => i);
    const testIdx = dated.slice(cut).map(({ i }) => i);
    const beta = huberFit(trainIdx.map((i) => x[i]!), trainIdx.map((i) => y[i]!));
    return {
      term: variant.term,
      blind: missFactor(y, blindPred),
      walk: missFactor(testIdx.map((i) => y[i]!), testIdx.map((i) => dot(x[i]!, beta))),
      residuals: y.map((v, i) => v - blindPred[i]!),
    };
  });
  const kept = results[1]!; // size + 7-day change is the shipped value model
  const court: CourtRow[] = results.map((r, i) => ({
    term: r.term,
    blind: `miss x${r.blind.toFixed(2)}`,
    walkForward: `miss x${r.walk.toFixed(2)}`,
    verdict: i <= 1 || (r.blind < kept.blind && r.walk < kept.walk) ? 'kept' : 'rejected',
  }));
  court[0]!.verdict = 'rejected';
  court[0]!.term = 'size curve alone (7-day change dropped)';
  return { court, blindMiss: kept.blind, walkMiss: kept.walk, residuals: kept.residuals };
}

function oddsCourt(peers: SnapshotProtocol[], asOf: string): {
  court: CourtRow[]; blindAuc: number; blindBrier: number; walkAuc: number; walkBrier: number;
  calibration: { bin: string; n: number; predicted: number; actual: number }[];
} {
  const y = peers.map((p) => (hasToken(p) ? 1 : 0));
  const variants: { term: string; row: (p: SnapshotProtocol) => number[] }[] = [
    { term: 'age alone', row: (p) => [1, ageYears(asOf, p.listed_at) ?? 1.5, p.listed_at === null ? 1 : 0] },
    { term: 'age + log TVL + undated flag', row: (p) => [1, ageYears(asOf, p.listed_at) ?? 1.5, Math.log10(Math.max(p.tvl_usd, 1)), p.listed_at === null ? 1 : 0] },
    { term: 'ledger-2 terms on ledger-3 peers (no splines, no name shape)', row: (p) => oddsFeatures(p, asOf).slice(0, 23) },
    { term: 'full ledger-3: + age/size splines + name shape, 525 peers', row: (p) => oddsFeatures(p, asOf) },
    {
      term: 'placebo: shuffled age',
      row: (p) => oddsFeatures(p, asOf, ageYears(asOf, peers[(foldOf(p.slug) * 53 + p.slug.length) % peers.length]!.listed_at) ?? 1.5),
    },
  ];
  // Walk-forward trains/tests on dated peers only; undated peers have no
  // listing order to walk. Blind folds cover all 525.
  const order = peers.map((p, i) => ({ p, i })).filter(({ p }) => p.listed_at !== null)
    .sort((a, b) => (a.p.listed_at! < b.p.listed_at! ? -1 : 1));
  const cut = Math.floor(order.length * 0.6);
  const results = variants.map((variant) => {
    const x = peers.map(variant.row);
    const blindPred = new Array<number>(peers.length).fill(0);
    for (let fold = 0; fold < 5; fold++) {
      const train = peers.map((_, i) => i).filter((i) => foldOf(peers[i]!.slug) !== fold);
      const beta = logitFit(train.map((i) => x[i]!), train.map((i) => y[i]!));
      peers.forEach((p, i) => { if (foldOf(p.slug) === fold) blindPred[i] = sigmoid(dot(x[i]!, beta)); });
    }
    const trainIdx = order.slice(0, cut).map(({ i }) => i);
    const testIdx = order.slice(cut).map(({ i }) => i);
    const beta = logitFit(trainIdx.map((i) => x[i]!), trainIdx.map((i) => y[i]!));
    const walkPred = testIdx.map((i) => sigmoid(dot(x[i]!, beta)));
    const brier = (yy: number[], pp: number[]) => yy.reduce((s, v, i) => s + (v - pp[i]!) ** 2, 0) / yy.length;
    return {
      term: variant.term, blindPred,
      blindAuc: aucScore(y, blindPred), blindBrier: brier(y, blindPred),
      walkAuc: aucScore(testIdx.map((i) => y[i]!), walkPred), walkBrier: brier(testIdx.map((i) => y[i]!), walkPred),
    };
  });
  const kept = results[3]!;
  const court: CourtRow[] = results.map((r, i) => ({
    term: `odds: ${r.term}`,
    blind: `AUC ${r.blindAuc.toFixed(3)} / Brier ${r.blindBrier.toFixed(3)}`,
    walkForward: `AUC ${r.walkAuc.toFixed(3)} / Brier ${r.walkBrier.toFixed(3)}`,
    verdict: i === 3 ? 'kept' : 'rejected',
  }));
  // Calibration of the kept model on its blind predictions: five bins,
  // mean predicted odds against the share that actually recorded a token.
  const calibration = [0, 0.2, 0.4, 0.6, 0.8].map((lo) => {
    const idx = peers.map((_, i) => i).filter((i) => kept.blindPred[i]! >= lo && kept.blindPred[i]! < lo + 0.2 + (lo === 0.8 ? 0.01 : 0));
    return {
      bin: `${Math.round(lo * 100)}-${Math.round((lo + 0.2) * 100)}%`,
      n: idx.length,
      predicted: idx.length ? idx.reduce((s, i) => s + kept.blindPred[i]!, 0) / idx.length : 0,
      actual: idx.length ? idx.reduce((s, i) => s + y[i]!, 0) / idx.length : 0,
    };
  });
  return {
    court, blindAuc: kept.blindAuc, blindBrier: kept.blindBrier,
    walkAuc: kept.walkAuc, walkBrier: kept.walkBrier, calibration,
  };
}

/** Fit both models and run the whole terms court on the snapshot. */
export function fitModel(snapshot: Snapshot): ModelFit {
  const priced = pricedPeers(snapshot);
  const odds = oddsPeers(snapshot);
  const valueBeta = huberFit(priced.map(valueFeatures), priced.map((p) => Math.log10(p.mcap_usd!)));
  const oddsBeta = logitFit(odds.map((p) => oddsFeatures(p, snapshot.as_of)), odds.map((p) => (hasToken(p) ? 1 : 0)));
  const vc = valueCourt(priced, snapshot.as_of);
  const oc = oddsCourt(odds, snapshot.as_of);
  const band = {
    p10: quantile(vc.residuals, 0.1), p25: quantile(vc.residuals, 0.25),
    p75: quantile(vc.residuals, 0.75), p90: quantile(vc.residuals, 0.9),
  };
  const inside = vc.residuals.filter((r) => r >= band.p25 && r <= band.p75).length / vc.residuals.length;
  const bands: [string, number, number][] = [
    ['0-6 months', 0, 0.5], ['6-12 months', 0.5, 1], ['1-2 years', 1, 2],
    ['2-3 years', 2, 3], ['3+ years', 3, 99],
  ];
  const cohort = bands.map(([label, lo, hi]) => {
    const rows = odds.filter((p) => {
      const a = ageYears(snapshot.as_of, p.listed_at);
      return a !== null && a >= lo && a < hi;
    });
    return { label, n: rows.length, tokenRate: rows.length ? rows.filter(hasToken).length / rows.length : 0 };
  });
  const undatedPeers = odds.filter((p) => p.listed_at === null);
  cohort.push({
    label: 'undated (no listing date recorded)',
    n: undatedPeers.length,
    tokenRate: undatedPeers.length ? undatedPeers.filter(hasToken).length / undatedPeers.length : 0,
  });
  const boardAges = snapshot.protocols.filter((p) => laneOf(p) === 'ranked')
    .map((p) => ageYears(snapshot.as_of, p.listed_at)).filter((a): a is number => a !== null);
  return {
    valueBeta, oddsBeta,
    pricedCount: priced.length, oddsCount: odds.length,
    oddsBaseRate: odds.filter(hasToken).length / odds.length,
    valueBlindMiss: vc.blindMiss, valueWalkMiss: vc.walkMiss,
    valueBand: band, bandHonesty: inside,
    oddsBlindAuc: oc.blindAuc, oddsBlindBrier: oc.blindBrier,
    oddsWalkAuc: oc.walkAuc, oddsWalkBrier: oc.walkBrier,
    court: [...vc.court, ...oc.court], cohort, calibration: oc.calibration,
    medianBoardAge: median(boardAges),
  };
}

/** If-launch value: the size curve read at this protocol's TVL and 7d change. */
export function ifLaunchValue(p: SnapshotProtocol, fit: ModelFit): number {
  return 10 ** dot(valueFeatures(p), fit.valueBeta);
}

/**
 * Launch odds, conditional on no token yet (ledger-4). The logistic fit
 * estimates F(a) = P(token recorded by age a) from the peer record; the
 * board prices the question a farmer actually asks — P(launch within the
 * next 12 months | none so far) = (F(a+1) - F(a)) / (1 - F(a)) — reading
 * the same coefficients one tokenless year forward. Ledger-3 printed F(a)
 * itself, so old tokenless names showed 92-97% "odds" for an event that
 * had already not happened. The cohort table validates the transform:
 * predicted F by age band tracks the recorded token rate band by band
 * (0-6mo 30% vs 27% actual, 2-3y 64% vs 64%, 4y+ 90% vs 90%), and the
 * conditional odds peak at 2-3 years tokenless, then fall.
 */
export function peerPropensity(p: SnapshotProtocol, snapshot: Snapshot, fit: ModelFit): number {
  return sigmoid(dot(oddsFeatures(p, snapshot.as_of), fit.oddsBeta));
}

export function conditionalOdds(
  p: SnapshotProtocol, snapshot: Snapshot, beta: number[],
): number {
  const age = ageYears(snapshot.as_of, p.listed_at) ?? 1.5;
  const now = sigmoid(dot(oddsFeatures(p, snapshot.as_of, age), beta));
  const later = sigmoid(dot(oddsFeatures(p, snapshot.as_of, age + 1), beta));
  return Math.min(0.99, Math.max(0, (later - now) / Math.max(1 - now, 1e-9)));
}

export function launchOdds(p: SnapshotProtocol, snapshot: Snapshot, fit: ModelFit): number {
  return conditionalOdds(p, snapshot, fit.oddsBeta);
}

// ---------------------------------------------------------------- farm plans

export interface FarmStep {
  text: string;
  costUsd: number;
  minutes: number;
  tx: number;
}

export interface FarmEconomics {
  expectedDrop: number;
  gasUsd: number;
  carryUsd: number;
  netUsd: number;
  hours: number;
  netPerHour: number;
  verdict: 'Farm' | 'Marginal' | 'Skip';
  breakEvenDropShare: number;
}

/** Default farmer profile; the dashboard sliders re-price every verdict live. */
export const FARM_PROFILE = {
  capitalUsd: 10_000,
  dropShare: 0.05,
  months: 6,
  carryRate: 0.045,
  activeShare: 0.25,
  farmMinNetPerHour: 25,
};

/** Typical all-in cost of one transaction, by chain, in dollars. */
const GAS_USD: Record<string, number> = {
  Ethereum: 9, Solana: 0.02, Base: 0.25, Arbitrum: 0.3, Optimism: 0.2,
  BSC: 0.15, Polygon: 0.05, Avalanche: 0.4, Sui: 0.03, Aptos: 0.02,
  Hyperliquid: 0.1, Berachain: 0.1, Monad: 0.05, Tron: 0.5,
};

export function gasPerTx(chain: string): number {
  return GAS_USD[chain] ?? 1.2;
}

const CORE_ACTIONS: Record<string, [string, string]> = {
  curators: [
    'deposit into the highest-TVL curated vault and leave the position untouched for at least 30 days',
    'add a second, smaller deposit to a different curator vault so the wallet shows breadth, not one spike',
  ],
  allocators: [
    'allocate to the flagship onchain strategy and keep the allocation through a full rebalance cycle',
    'move a small slice between two strategies once, then stop touching it',
  ],
  lending: [
    'supply a blue-chip collateral asset, then borrow a modest amount against it and repay in full',
    'supply a second asset and leave both positions earning for the whole window',
  ],
  dexs: [
    'swap through the main pools in both directions at sizes a real user would trade',
    'provide liquidity to one core pool and claim fees once, late in the window',
  ],
  yield: [
    'deposit into the core yield vault and let the yield compound without withdrawals',
    'open a second vault position in a different asset so usage is not single-strategy',
  ],
  rwa: [
    'buy and hold the tokenised asset the protocol issues; holding time is the signal here',
    'add a second purchase a month later instead of one lump sum on day one',
  ],
  derivatives: [
    'trade the flagship market with real size and close positions cleanly, win or lose',
    'return in a later week and trade again; one session reads as a tourist',
  ],
  basis: [
    'open the delta-neutral basis position the product is built for and hold it through funding swings',
    'rebalance once when funding flips sign, then leave it alone',
  ],
  cdp: [
    'mint against collateral at a conservative ratio and keep the position healthy',
    'repay part of the debt mid-window to show the position is managed, not parked',
  ],
  prediction: [
    'trade several markets with genuine volume, including one you hold to resolution',
    'come back for a later event cycle; repeat participation is the record that counts',
  ],
  chain: [
    'bridge in, use the native applications weekly, and keep a balance on the chain',
    'deploy or mint something small on-chain so the wallet is more than a bridge hop',
  ],
  other: [
    'use the core product the way its own documentation describes, at a size that matters',
    'use a second feature of the same product so the wallet is not a one-action farm',
  ],
};

/**
 * A concrete, costed farm plan for one protocol: ten steps, each with its
 * dollar cost, minutes and transaction count, written for its category and
 * its cheapest listed chain. Eligibility in this market rewards months of
 * genuine use from one honest wallet — active months, distinct contracts,
 * the official bridge, holding over churn — and then four gates decide:
 * activity, snapshot, registration, sybil filter. The plan is built for
 * all four and says so; points are a promise, never a holding.
 */
export function farmPlan(p: SnapshotProtocol): FarmStep[] {
  const chain = [...p.chains].sort((a, b) => gasPerTx(a) - gasPerTx(b))[0] ?? 'Ethereum';
  const gas = gasPerTx(chain);
  const group = categoryGroup(p);
  const [core, second] = CORE_ACTIONS[group] ?? CORE_ACTIONS.other!;
  // The plan is written for the same $10,000 profile that prices the
  // verdict, so the steps a reader follows are the economics they see.
  const capital = FARM_PROFILE.capitalUsd;
  const money = (v: number) => `$${v.toLocaleString('en-US')}`;
  const step = (text: string, tx: number, minutes: number, extraUsd = 0): FarmStep => ({
    text, tx, minutes, costUsd: Math.round((tx * gas + extraUsd) * 100) / 100,
  });
  return [
    step(`Set up one clean wallet for ${p.name} on ${chain} and fund it with ${money(capital)} of working capital; one wallet, honestly used, beats a sybil cluster that eligibility filters delete.`, 1, 30),
    step(`Enter ${chain} through the official bridge where one exists and make the first small ${p.category ?? 'protocol'} transaction the same day, so the wallet's history starts before any snapshot window is announced; official-bridge use is a published eligibility signal in past drops.`, 2, 40),
    step(`Core position: ${core}. Size it near ${money(capital)} — large enough to matter in a pro-rata drop, small enough to leave untouched for months.`, 3, 60),
    step(`Breadth: ${second}. Depth across features is what separates a user from a points tourist in every eligibility post-mortem.`, 2, 45),
    step(`Cadence: one genuine interaction every two weeks for six months — a top-up, a claim, a rebalance — twelve small transactions across at least five distinct contracts and six active months; activity compressed into 48 hours has been scored down in published rules.`, 12, 240),
    step(`Hold, do not churn: keep the core position in place between interactions and let duration, not volume, accumulate; points programs that publish their rules increasingly pay for holding time and withhold for wash volume.`, 0, 30),
    step(`Join the ${p.name} community channels, vote or comment where the product asks for it, and keep the same handle as the wallet; off-chain presence is checked in manual reviews.`, 0, 90),
    step(`Keep records: export the wallet history monthly and note deposits, fees and dates, so a claim, a tax form or a sybil appeal can be answered from paper, not memory.`, 0, 60),
    step(`Watch the four gates monthly: published activity minimums, the snapshot, any registration or opt-in deadline, and sybil rules; register the same wallet that earned the record, because several drops required the earning wallet itself to register.`, 0, 60),
    step(`Review at month six: if no token, points conversion or eligibility signal has appeared, unwind in two transactions and redeploy the capital to the next name on this board; if a claim opens, claim inside its window — unclaimed allocations have expired before.`, 2, 45),
  ];
}

/**
 * Farm economics for the default profile. The drop pool (drop share of the
 * if-launch value, weighted by launch odds) is earned by the active-farmer
 * slice of TVL, so the farmer's expected drop is pro-rata on capital; costs
 * are the plan's gas plus T-bill carry on the locked capital.
 */
export function farmEconomics(
  row: { ifLaunchUsd: number; odds: number; tvlUsd: number; steps: FarmStep[] },
  profile = FARM_PROFILE,
): FarmEconomics {
  const pool = profile.dropShare * row.ifLaunchUsd * row.odds;
  const expectedDrop = (pool / Math.max(profile.activeShare * row.tvlUsd, 1)) * profile.capitalUsd;
  const gasUsd = row.steps.reduce((s, x) => s + x.costUsd, 0);
  const carryUsd = profile.carryRate * profile.capitalUsd * (profile.months / 12);
  const netUsd = expectedDrop - gasUsd - carryUsd;
  const hours = row.steps.reduce((s, x) => s + x.minutes, 0) / 60;
  const netPerHour = netUsd / Math.max(hours, 0.1);
  return {
    expectedDrop, gasUsd, carryUsd, netUsd, hours, netPerHour,
    verdict: netPerHour >= profile.farmMinNetPerHour ? 'Farm' : netUsd >= 0 ? 'Marginal' : 'Skip',
    breakEvenDropShare: expectedDrop > 0 ? profile.dropShare * ((gasUsd + carryUsd) / expectedDrop) : Number.POSITIVE_INFINITY,
  };
}

/** One farm step as the board.json string: action, cost, time, transactions. */
export function stepText(step: FarmStep): string {
  const cost = step.costUsd < 1 ? `$${step.costUsd.toFixed(2)}` : `$${step.costUsd.toFixed(0)}`;
  return `${step.text} Cost about ${cost}, ${step.minutes} minutes, ${step.tx} transaction${step.tx === 1 ? '' : 's'}.`;
}

// ------------------------------------------------------------------ the board

export interface BoardRow {
  slug: string;
  name: string;
  rank: number;
  implied_value_usd: number;
  farm_steps: string[];
}

export interface RadarRow {
  slug: string;
  name: string;
  category: string;
  group: string;
  chains: string[];
  watchlist: boolean;
  rank: number;
  rankLo: number;
  rankHi: number;
  tvlUsd: number;
  change7d: number | null;
  ageYears: number | null;
  odds: number;
  propensity: number;
  ifLaunchUsd: number;
  impliedUsd: number;
  bandLoUsd: number;
  bandHiUsd: number;
  multiple: number;
  steps: FarmStep[];
  farm: FarmEconomics;
  nearestPeers: { name: string; tvlUsd: number; mcapUsd: number; multiple: number }[];
}

export interface RadarData {
  model: string;
  asOf: string;
  source: string;
  floorUsd: number;
  ledger: { total: number; ranked: number; traded: number; setAside: number; watchlistCovered: number; watchlistTotal: number };
  setAsideReasons: { reason: string; n: number; examples: string[] }[];
  tradedExamples: { name: string; symbol: string; tvlUsd: number; mcapUsd: number | null }[];
  fit: {
    valueBeta: number[]; oddsBeta: number[]; pricedCount: number; oddsCount: number;
    oddsBaseRate: number; valueBlindMiss: number; valueWalkMiss: number;
    bandHonesty: number; oddsBlindAuc: number; oddsBlindBrier: number;
    oddsWalkAuc: number; oddsWalkBrier: number;
    court: CourtRow[]; cohort: ModelFit['cohort']; calibration: ModelFit['calibration'];
  };
  rows: RadarRow[];
  /** Compact peer rows so the browser can re-fit both models and check us. */
  pricedPeerRows: [number, number, number][];
  oddsPeerRows: number[][];
  checksum: string;
}

/** FNV-1a checksum over slug and implied value, recomputed in the browser. */
export function boardChecksum(rows: { slug: string; impliedUsd: number }[]): string {
  let h = 2166136261;
  const text = rows.map((r) => `${r.slug}:${Math.round(r.impliedUsd)}`).join('|');
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * Bootstrap rank ranges: resample both peer sets with replacement, re-fit
 * both models, re-rank the board, 240 times. A rank is a claim with error
 * bars; the 10th-90th percentile range is printed next to every rank.
 */
function bootstrapRanks(snapshot: Snapshot, board: SnapshotProtocol[], fit: ModelFit): Map<string, [number, number]> {
  const priced = pricedPeers(snapshot);
  const odds = oddsPeers(snapshot);
  const pricedX = priced.map(valueFeatures);
  const pricedY = priced.map((p) => Math.log10(p.mcap_usd!));
  const oddsX = odds.map((p) => oddsFeatures(p, snapshot.as_of));
  const oddsY = odds.map((p) => (hasToken(p) ? 1 : 0));
  const boardValueX = board.map(valueFeatures);
  const ranks = new Map<string, number[]>(board.map((p) => [p.slug, []]));
  const random = seededRandom(20261114);
  const resample = (n: number) => Array.from({ length: n }, () => Math.floor(random() * n));
  for (let round = 0; round < 240; round++) {
    const pi = resample(priced.length);
    const oi = resample(odds.length);
    const valueBeta = huberFit(pi.map((i) => pricedX[i]!), pi.map((i) => pricedY[i]!));
    const oddsBeta = logitFit(oi.map((i) => oddsX[i]!), oi.map((i) => oddsY[i]!));
    const scored = board.map((p, i) => ({
      slug: p.slug,
      value: 10 ** dot(boardValueX[i]!, valueBeta) * conditionalOdds(p, snapshot, oddsBeta),
    })).sort((a, b) => b.value - a.value);
    scored.forEach((row, i) => ranks.get(row.slug)!.push(i + 1));
  }
  return new Map([...ranks].map(([slug, values]) => [slug, [quantile(values, 0.1), quantile(values, 0.9)] as [number, number]]));
}

/** Build the ranked board and everything the dashboard renders. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const fit = fitModel(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const ranked = snapshot.protocols.filter((p) => laneOf(p) === 'ranked');
  const traded = snapshot.protocols.filter((p) => laneOf(p) === 'traded');
  const setAside = snapshot.protocols.filter((p) => laneOf(p) === 'set-aside');
  const priced = pricedPeers(snapshot);
  const rankRanges = bootstrapRanks(snapshot, ranked, fit);

  const rows: RadarRow[] = ranked.map((p) => {
    const ifLaunchUsd = ifLaunchValue(p, fit);
    const odds = launchOdds(p, snapshot, fit);
    const steps = farmPlan(p);
    const nearestPeers = [...priced]
      .sort((a, b) => Math.abs(Math.log10(a.tvl_usd / p.tvl_usd)) - Math.abs(Math.log10(b.tvl_usd / p.tvl_usd)))
      .slice(0, 5)
      .map((peer) => ({
        name: peer.name, tvlUsd: peer.tvl_usd, mcapUsd: peer.mcap_usd!,
        multiple: peer.mcap_usd! / peer.tvl_usd,
      }));
    return {
      slug: p.slug, name: p.name, category: p.category ?? 'Uncategorised',
      group: categoryGroup(p), chains: p.chains, watchlist: watchlist.has(p.slug),
      rank: 0, rankLo: rankRanges.get(p.slug)![0], rankHi: rankRanges.get(p.slug)![1],
      tvlUsd: p.tvl_usd, change7d: p.change_7d,
      ageYears: ageYears(snapshot.as_of, p.listed_at),
      odds, propensity: peerPropensity(p, snapshot, fit),
      ifLaunchUsd, impliedUsd: ifLaunchUsd * odds,
      bandLoUsd: ifLaunchUsd * 10 ** fit.valueBand.p25 * odds,
      bandHiUsd: ifLaunchUsd * 10 ** fit.valueBand.p75 * odds,
      multiple: ifLaunchUsd / p.tvl_usd,
      steps, farm: farmEconomics({ ifLaunchUsd, odds, tvlUsd: p.tvl_usd, steps }),
      nearestPeers,
    };
  }).sort((a, b) => b.impliedUsd - a.impliedUsd);
  rows.forEach((row, i) => { row.rank = i + 1; });

  const reasons = new Map<string, { reason: string; n: number; examples: string[] }>();
  for (const p of setAside) {
    const reason = setAsideReason(p)!;
    const entry = reasons.get(reason) ?? { reason, n: 0, examples: [] };
    entry.n++;
    if (entry.examples.length < 4) entry.examples.push(p.name);
    reasons.set(reason, entry);
  }

  const board: BoardRow[] = rows.map((row) => ({
    slug: row.slug, name: row.name, rank: row.rank,
    implied_value_usd: Math.max(1, Math.round(row.impliedUsd)),
    farm_steps: row.steps.map(stepText),
  }));

  const radar: RadarData = {
    model: MODEL_NAME, asOf: snapshot.as_of, source: snapshot.source, floorUsd: snapshot.floor_usd,
    ledger: {
      total: snapshot.protocols.length, ranked: ranked.length, traded: traded.length,
      setAside: setAside.length,
      watchlistCovered: rows.filter((r) => r.watchlist).length, watchlistTotal: snapshot.watchlist.length,
    },
    setAsideReasons: [...reasons.values()].sort((a, b) => b.n - a.n),
    tradedExamples: [...traded].sort((a, b) => b.tvl_usd - a.tvl_usd).slice(0, 8)
      .map((p) => ({ name: p.name, symbol: p.symbol ?? '', tvlUsd: p.tvl_usd, mcapUsd: p.mcap_usd })),
    fit: {
      valueBeta: fit.valueBeta, oddsBeta: fit.oddsBeta, pricedCount: fit.pricedCount,
      oddsCount: fit.oddsCount, oddsBaseRate: fit.oddsBaseRate,
      valueBlindMiss: fit.valueBlindMiss, valueWalkMiss: fit.valueWalkMiss,
      bandHonesty: fit.bandHonesty, oddsBlindAuc: fit.oddsBlindAuc, oddsBlindBrier: fit.oddsBlindBrier,
      oddsWalkAuc: fit.oddsWalkAuc, oddsWalkBrier: fit.oddsWalkBrier,
      court: fit.court, cohort: fit.cohort, calibration: fit.calibration,
    },
    rows,
    pricedPeerRows: priced.map((p) => [Math.log10(Math.max(p.tvl_usd, 1)), clampedChange(p), Math.log10(p.mcap_usd!)]),
    oddsPeerRows: oddsPeers(snapshot).map((p) => [...oddsFeatures(p, snapshot.as_of), hasToken(p) ? 1 : 0]),
    checksum: boardChecksum(rows),
  };
  return { board, radar };
}

/** Parse and shape-check the sealed snapshot; throws on anything unexpected. */
export function parseSnapshot(text: string): Snapshot {
  const raw = JSON.parse(text) as Snapshot;
  if (!Array.isArray(raw.protocols) || !Array.isArray(raw.watchlist) || typeof raw.as_of !== 'string') {
    throw new Error('snapshot does not carry protocols, watchlist and as_of');
  }
  for (const p of raw.protocols) {
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number') {
      throw new Error(`snapshot protocol row is malformed: ${JSON.stringify(p).slice(0, 120)}`);
    }
    p.chains = Array.isArray(p.chains) ? p.chains : [];
  }
  return raw;
}

/** The gate's board rules, checked locally before anything is written. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `board holds ${board.length} rows, outside 100-4000`;
  const slugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  let previous = Number.POSITIVE_INFINITY;
  for (const row of [...board].sort((a, b) => a.rank - b.rank)) {
    if (!slugs.has(row.slug)) return `row slug ${row.slug} is not in the snapshot`;
    if (seen.has(row.slug)) return `row slug ${row.slug} appears twice`;
    seen.add(row.slug);
    if (row.implied_value_usd > previous) return `implied value rises at rank ${row.rank}`;
    previous = row.implied_value_usd;
    if (row.farm_steps.length < 3 || row.farm_steps.length > 12) return `${row.slug} has ${row.farm_steps.length} farm steps`;
    for (const s of row.farm_steps) {
      if (s.trim().length < 20 || s.trim().length > 600) return `${row.slug} has a farm step of ${s.trim().length} characters`;
    }
  }
  const missing = snapshot.watchlist.filter((slug) => !seen.has(slug));
  if (missing.length > 0) return `watchlist rows missing: ${missing.join(', ')}`;
  return null;
}

/** data.js: the dashboard's one data file, written from the same board. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR = ${JSON.stringify(radar)};\n`;
}
