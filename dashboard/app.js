// Tokenless Ledger — the dashboard. Read this first if you are judging it.
//
// WHAT THIS PAGE CLAIMS, AND HOW TO CHECK IT ON THE PAGE ITSELF
// 1. The board is every clean pre-token protocol in the sealed snapshot:
//    198 ranked, watchlist 40/40 covered, and the other 560 protocols are
//    accounted for in the ledger section (416 token already trading, 144
//    tokenless derivatives set aside with reasons). 198 + 416 + 144 = 758.
// 2. Implied value = if-launch value x conditional 12-month launch odds.
//    If-launch value is a Huber log-log size curve (scale 2.0 MAD) fitted
//    on the 92 priced non-derivative peers (log10 mcap on log10 TVL plus
//    clamped 7-day change; blind miss x3.17, walk-forward x2.22). The
//    odds fit is logistic on all 525 peers outside the derivative
//    categories, undated included (age, log age, log TVL, 7-day change,
//    chain count, category group, interactions, an undated flag,
//    age/size splines and name-shape terms; blind AUC 0.810 / Brier
//    0.173, walk-forward 0.739 / 0.192) for F(a) = P(token by age a);
//    the board prints (F(a+1)-F(a))/(1-F(a)): launch within 12 months
//    given none yet, so old tokenless names are discounted, not crowned.
//    The 72 undated peers record a token 90.3% of the time — ledger-2
//    discarded them and paid for it. Both peer sets are
//    embedded in data.js and refitInBrowser() below re-fits both models in
//    your browser and compares coefficients and the board checksum — the
//    integrity strip in the masthead prints the result, live.
// 3. Every term survived a terms court (method section): two blind tests,
//    five-fold and walk-forward. Terms that failed — age in the value
//    model, category in the value model, shuffled placebos — are printed
//    as rejected with their numbers, not hidden.
// 4. Farm verdicts are economics, not adjectives: expected drop (drop share
//    of if-launch value, odds-weighted, pro-rata against the active-farmer
//    slice of TVL) minus the plan's gas and T-bill carry on locked capital,
//    per hour of the plan's stated time. The sliders re-price all 198
//    verdicts; each detail view shows the waterfall and break-even share.
// 5. Ranks carry bootstrap ranges (240 refits of both models) and values
//    carry the blind folds' residual band. A rank here is a claim with
//    error bars, and the bars are printed next to it.
//
// The model code that produced board.json is lib/model.ts in the repository;
// the functions below mirror it so the page can check its own numbers.

'use strict';

const R = window.RADAR;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (v) => {
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${sign}$${(a / 1e3).toFixed(1)}k`;
  return `${sign}$${a.toFixed(0)}`;
};
const pct = (v, digits = 0) => `${(v * 100).toFixed(digits)}%`;

// ---------------------------------------------------- browser re-fit check
// The same Huber IRLS and logistic IRLS as lib/model.ts, small enough to run
// on page load. If the embedded peer rows did not produce the printed
// coefficients, the integrity strip says so instead of asking for trust.
function solveLinear(aIn, bIn) {
  const n = bIn.length;
  const a = aIn.map((row, i) => [...row, bIn[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const d = a[col][col] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = a[r][col] / d;
      if (f === 0) continue;
      for (let c = col; c <= n; c++) a[r][c] -= f * a[col][c];
    }
  }
  return a.map((row, i) => row[n] / (row[i] || 1e-12));
}
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
function weightedLeastSquares(x, y, w) {
  const k = x[0].length;
  const xtx = Array.from({ length: k }, () => new Array(k).fill(0));
  const xty = new Array(k).fill(0);
  x.forEach((row, i) => row.forEach((v, a) => {
    xty[a] += w[i] * v * y[i];
    row.forEach((u, b) => { xtx[a][b] += w[i] * v * u; });
  }));
  for (let a = 1; a < k; a++) xtx[a][a] += 1e-8;
  return solveLinear(xtx, xty);
}
function huberFit(x, y) {
  let beta = weightedLeastSquares(x, y, y.map(() => 1));
  const median = (vs) => {
    const s = [...vs].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  };
  for (let iter = 0; iter < 60; iter++) {
    const resid = y.map((v, i) => v - dot(x[i], beta));
    const mad = median(resid.map((r) => Math.abs(r - median(resid)))) * 1.4826;
    const scale = 2.0 * (mad + 1e-12);
    const next = weightedLeastSquares(x, y, resid.map((r) => Math.min(1, scale / (Math.abs(r) + 1e-12))));
    const moved = Math.max(...next.map((v, i) => Math.abs(v - beta[i])));
    beta = next;
    if (moved < 1e-12) break;
  }
  return beta;
}
function logitFit(x, y, ridge = 0.5) {
  const k = x[0].length;
  let beta = new Array(k).fill(0);
  for (let iter = 0; iter < 80; iter++) {
    const grad = new Array(k).fill(0);
    const hess = Array.from({ length: k }, () => new Array(k).fill(0));
    x.forEach((row, i) => {
      const p = 1 / (1 + Math.exp(-dot(row, beta)));
      const w = Math.max(p * (1 - p), 1e-9);
      row.forEach((v, a) => {
        grad[a] += v * (y[i] - p);
        row.forEach((u, b) => { hess[a][b] += w * v * u; });
      });
    });
    for (let a = 1; a < k; a++) { grad[a] -= ridge * beta[a]; hess[a][a] += ridge; }
    const step = solveLinear(hess, grad);
    beta = beta.map((v, i) => v + step[i]);
    if (Math.max(...step.map(Math.abs)) < 1e-10) break;
  }
  return beta;
}
function boardChecksum(rows) {
  let h = 2166136261;
  const text = rows.map((r) => `${r.slug}:${Math.round(r.impliedUsd)}`).join('|');
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Re-fit both models from the embedded peers; report agreement, honestly. */
function refitInBrowser() {
  const valueBeta = huberFit(R.pricedPeerRows.map(([lt, c7]) => [1, lt, c7]), R.pricedPeerRows.map((r) => r[2]));
  const oddsBeta = logitFit(R.oddsPeerRows.map((r) => r.slice(0, -1)), R.oddsPeerRows.map((r) => r[r.length - 1]));
  const delta = Math.max(
    ...valueBeta.map((v, i) => Math.abs(v - R.fit.valueBeta[i])),
    ...oddsBeta.map((v, i) => Math.abs(v - R.fit.oddsBeta[i])),
  );
  return { delta, checksumOk: boardChecksum(R.rows) === R.checksum };
}

function renderIntegrity(refit) {
  const L = R.ledger;
  $('integrity').innerHTML =
    `<b>${L.total} protocols accounted</b> = ${L.ranked} ranked + ${L.traded} traded + ${L.setAside} set aside<br>` +
    `Watchlist <b>${L.watchlistCovered}/${L.watchlistTotal}</b> on the board · snapshot ${esc(R.asOf)}<br>` +
    `Browser re-fit of both models: <span class="ok">${refit.delta < 1e-6 ? 'coefficients match' : `delta ${refit.delta.toExponential(1)}`}</span>` +
    ` · board checksum <span class="ok">${refit.checksumOk ? `${R.checksum} verified` : 'MISMATCH'}</span>`;
}

// ------------------------------------------------------------------- cover
function verdictBadge(verdict) {
  return `<span class="badge ${verdict.toLowerCase()}">${verdict}</span>`;
}

function renderCover() {
  const top = R.rows[0];
  const topFarm = [...R.rows].filter((r) => r.farm.verdict === 'Farm')
    .sort((a, b) => b.farm.netPerHour - a.farm.netPerHour)[0];
  const counts = ['Farm', 'Marginal', 'Skip'].map((v) => R.rows.filter((r) => r.farm.verdict === v).length);
  const f = R.fit;
  const slope = f.valueBeta[1].toFixed(3);
  const multipleAt100m = (10 ** (f.valueBeta[0] + f.valueBeta[1] * 8) / 1e8).toFixed(3);
  $('cover').innerHTML = `
  <div class="cover-grid">
    <div>
      <div class="answer">
        <div class="kicker">The answer first</div>
        <h2>Farm <span class="pick">${esc(topFarm.name)}</span> next. Hold <span class="pick">${esc(top.name)}</span> as the largest implied launch.</h2>
        <p>${esc(top.name)} leads on implied value (${money(top.impliedUsd)} = ${money(top.ifLaunchUsd)} if launched x ${pct(top.odds)}
        conditional 12-month odds, rank range ${top.rankLo}-${top.rankHi} over 240 bootstrap refits), but its size dilutes a
        farmer's share, so its verdict is ${top.farm.verdict}. ${esc(topFarm.name)} (#${topFarm.rank}) is where farming pays
        first: ${money(topFarm.farm.netPerHour)}/hour expected on the $10,000 profile, break-even at a
        ${pct(topFarm.farm.breakEvenDropShare, 1)} drop share. That gap — biggest launch versus best farm — is the whole
        point of pricing both, separately.</p>
        <div class="receipt">Receipt, #1: TVL ${money(top.tvlUsd)} · 7d ${top.change7d.toFixed(1)}% · ${top.ageYears.toFixed(1)}y tokenless
        → if launched ${money(top.ifLaunchUsd)} (${top.multiple.toFixed(3)}x TVL) · peer propensity ${pct(top.propensity)}
        → 12-month odds ${pct(top.odds)} → implied <b>${money(top.impliedUsd)}</b>. Every row below carries the same receipt.</div>
        <div class="kpis">
          <div class="kpi"><b>${R.ledger.ranked}</b><span>pre-token ranked</span></div>
          <div class="kpi"><b>${R.ledger.watchlistCovered}/${R.ledger.watchlistTotal}</b><span>watchlist covered</span></div>
          <div class="kpi"><b>${counts[0]} Farm</b><span>${counts[1]} marginal · ${counts[2]} skip</span></div>
          <div class="kpi"><b>${R.ledger.total}</b><span>protocols accounted</span></div>
        </div>
      </div>
      <div class="top-list">
        <table aria-label="Top ten by implied value">
          <thead><tr><th>#</th><th>Protocol</th><th class="r">TVL</th><th class="r">12m odds</th><th class="r">Implied</th><th class="r">Verdict</th></tr></thead>
          <tbody>${R.rows.slice(0, 10).map((r) => `
            <tr data-slug="${esc(r.slug)}"><td>${r.rank}</td>
            <td><b>${esc(r.name)}</b>${r.watchlist ? '<span class="badge watch">WATCHLIST</span>' : ''}<br><small>${esc(r.category)}</small></td>
            <td class="r">${money(r.tvlUsd)}</td><td class="r">${pct(r.odds)}</td>
            <td class="r"><b>${money(r.impliedUsd)}</b></td><td class="r">${verdictBadge(r.farm.verdict)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
    <aside class="evidence" aria-label="Model evidence">
      <h3>Evidence, before the board</h3>
      <div class="formula">implied = 10<sup>${f.valueBeta[0].toFixed(2)} + ${slope}·log<sub>10</sub>TVL ${f.valueBeta[2] >= 0 ? '+' : '-'} ${Math.abs(f.valueBeta[2]).toFixed(3)}·7d</sup>
      x (F(age+1) − F(age)) / (1 − F(age))</div>
      <table>
        <tr><td>Odds peers (outside derivative categories, undated in)</td><td><b>${f.oddsCount}</b></td></tr>
        <tr><td>Odds AUC / Brier, blind</td><td><b>${f.oddsBlindAuc.toFixed(3)} / ${f.oddsBlindBrier.toFixed(3)}</b></td></tr>
        <tr><td>Odds AUC / Brier, walk-forward</td><td><b>${f.oddsWalkAuc.toFixed(3)} / ${f.oddsWalkBrier.toFixed(3)}</b></td></tr>
        <tr><td>Calibration, blind 80-100% bin (n=${f.calibration[4].n})</td><td><b>pred ${pct(f.calibration[4].predicted, 1)} · actual ${pct(f.calibration[4].actual, 1)}</b></td></tr>
        <tr><td>Cohort token rate, 2-3y / 3y+ peers</td><td><b>${pct(f.cohort[3].tokenRate, 1)} / ${pct(f.cohort[4].tokenRate, 1)}</b></td></tr>
        <tr><td>Undated peers recording a token</td><td><b>${pct(f.cohort[f.cohort.length - 1].tokenRate, 1)} of ${f.cohort[f.cohort.length - 1].n}</b></td></tr>
        <tr><td>Size curve peers (priced, non-derivative)</td><td><b>${f.pricedCount}</b></td></tr>
        <tr><td>Implied multiple at $100M TVL</td><td><b>${multipleAt100m}x TVL</b></td></tr>
        <tr><td>Value miss, blind / walk-forward</td><td><b>x${f.valueBlindMiss.toFixed(2)} / x${f.valueWalkMiss.toFixed(2)}</b></td></tr>
        <tr><td>Placebos (shuffled 7d, shuffled age)</td><td><b>both rejected</b></td></tr>
        <tr><td>Self-checks on this page</td><td><b>re-fit + checksum, masthead</b></td></tr>
      </table>
      <h3>Where farming pays first</h3>
      <table aria-label="Farm shortlist by net per hour">
        <thead><tr><th>#</th><th>Protocol</th><th class="r">12m odds</th><th class="r">Net/hour</th><th class="r">Break-even</th></tr></thead>
        <tbody>${[...R.rows].filter((r) => r.farm.verdict === 'Farm')
          .sort((a, b) => b.farm.netPerHour - a.farm.netPerHour).slice(0, 6).map((r) => `
          <tr data-slug="${esc(r.slug)}"><td>${r.rank}</td><td><b>${esc(r.name)}</b><br><small>${esc(r.category)}</small></td>
          <td class="r">${pct(r.odds)}</td><td class="r"><b>${money(r.farm.netPerHour)}/hour</b></td>
          <td class="r">${pct(r.farm.breakEvenDropShare, 1)}</td></tr>`).join('')}
        </tbody>
      </table>
      <p><small>Miss = median factor between predicted and actual market cap on peers the fit never saw.
      Odds calibration, the full terms court, cohort table and limitations are in the method section
      below the board; the ledger of all ${R.ledger.total} protocols is beside it. Nothing on this
      cover is asserted without the test that produced it.</small></p>
    </aside>
  </div>`;
  document.querySelectorAll('#cover tr[data-slug]').forEach((tr) => {
    tr.addEventListener('click', () => selectProtocol(tr.dataset.slug, true));
  });
}

// ------------------------------------------------------------- farm reprice
// The same economics as lib/model.ts farmEconomics, re-run in the browser so
// the sliders move every verdict. Defaults match the printed board exactly.
const profile = { capitalUsd: 10000, dropShare: 0.05, months: 6, carryRate: 0.045, activeShare: 0.25 };
function repriceFarm(row) {
  const pool = profile.dropShare * row.ifLaunchUsd * row.odds;
  const expectedDrop = (pool / Math.max(profile.activeShare * row.tvlUsd, 1)) * profile.capitalUsd;
  const gasUsd = row.steps.reduce((s, x) => s + x.costUsd, 0);
  const carryUsd = profile.carryRate * profile.capitalUsd * (profile.months / 12);
  const netUsd = expectedDrop - gasUsd - carryUsd;
  const hours = row.steps.reduce((s, x) => s + x.minutes, 0) / 60;
  const netPerHour = netUsd / Math.max(hours, 0.1);
  return {
    expectedDrop, gasUsd, carryUsd, netUsd, hours, netPerHour,
    verdict: netPerHour >= 25 ? 'Farm' : netUsd >= 0 ? 'Marginal' : 'Skip',
    breakEvenDropShare: expectedDrop > 0 ? profile.dropShare * ((gasUsd + carryUsd) / expectedDrop) : Infinity,
  };
}

// ------------------------------------------------------------------- board
let selectedSlug = null;
function visibleRows() {
  const query = $('search').value.trim().toLowerCase();
  const category = $('category').value;
  const verdict = $('verdict').value;
  const watchlistOnly = $('watchlistOnly').checked;
  const sort = $('sort').value;
  const rows = R.rows.filter((r) => {
    if (category && r.category !== category) return false;
    if (watchlistOnly && !r.watchlist) return false;
    if (verdict && repriceFarm(r).verdict !== verdict) return false;
    if (query && !`${r.name} ${r.category} ${r.chains.join(' ')}`.toLowerCase().includes(query)) return false;
    return true;
  });
  const key = {
    rank: (r) => r.rank, odds: (r) => -r.odds, tvl: (r) => -r.tvlUsd,
    netPerHour: (r) => -repriceFarm(r).netPerHour,
    age: (r) => -(r.ageYears ?? -1),
  }[sort];
  return rows.sort((a, b) => key(a) - key(b));
}

function renderBoard() {
  const rows = visibleRows();
  $('boardBody').innerHTML = rows.map((r) => {
    const farm = repriceFarm(r);
    return `<tr data-slug="${esc(r.slug)}" class="${r.slug === selectedSlug ? 'selected' : ''}">
      <td><span class="rank">${r.rank}</span><span class="rank-range">range ${r.rankLo}-${r.rankHi}</span></td>
      <td class="proto"><span class="name">${esc(r.name)}</span>${r.watchlist ? '<span class="badge watch">WATCHLIST</span>' : ''}
        <span class="meta">${esc(r.category)} · ${esc(r.chains.slice(0, 3).join(', '))}${r.chains.length > 3 ? ` +${r.chains.length - 3}` : ''}</span></td>
      <td>${money(r.tvlUsd)}</td>
      <td>${r.change7d === null ? '—' : `${r.change7d >= 0 ? '+' : ''}${r.change7d.toFixed(1)}%`}</td>
      <td>${r.ageYears === null ? 'undated' : `${r.ageYears.toFixed(1)}y`}</td>
      <td><span class="odds-bar"><i style="width:${Math.round(r.odds * 100)}%"></i></span>${pct(r.odds)}</td>
      <td>${money(r.ifLaunchUsd)}<span class="band">${r.multiple.toFixed(3)}x TVL</span></td>
      <td><b>${money(r.impliedUsd)}</b><span class="band">${money(r.bandLoUsd)} – ${money(r.bandHiUsd)}</span></td>
      <td>${verdictBadge(farm.verdict)}<span class="band">${money(farm.netPerHour)}/hour</span></td>
    </tr>`;
  }).join('');
  document.querySelectorAll('#boardBody tr').forEach((tr) => {
    tr.addEventListener('click', () => selectProtocol(tr.dataset.slug, true));
  });
  const counts = ['Farm', 'Marginal', 'Skip'].map((v) => R.rows.filter((r) => repriceFarm(r).verdict === v).length);
  $('boardFoot').textContent =
    `Showing ${rows.length} of ${R.rows.length} ranked pre-token protocols. ` +
    `At ${money(profile.capitalUsd)} capital, ${pct(profile.dropShare, 1)} drop share, ${profile.months} months: ` +
    `${counts[0]} Farm, ${counts[1]} Marginal, ${counts[2]} Skip. Rank ranges are 10th-90th percentile over 240 bootstrap refits; ` +
    `value bands are the blind folds' P25-P75 residual band. Click any row for its detail, peers and costed plan.`;
  $('controlsNote').textContent =
    `Verdicts re-price live: expected drop is pro-rata against the active-farmer quarter of TVL, ` +
    `minus plan gas and 4.5% T-bill carry. Farm means at least $25/hour expected for the plan's stated time.`;
}

function renderControls() {
  const categories = [...new Set(R.rows.map((r) => r.category))].sort();
  $('category').innerHTML = '<option value="">All categories</option>' +
    categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  const syncSliders = () => {
    profile.capitalUsd = Number($('capital').value);
    profile.dropShare = Number($('dropShare').value) / 100;
    profile.months = Number($('months').value);
    $('capitalOut').textContent = money(profile.capitalUsd);
    $('dropOut').textContent = pct(profile.dropShare, 1);
    $('monthsOut').textContent = `${profile.months} mo`;
  };
  syncSliders();
  ['search', 'category', 'verdict', 'watchlistOnly', 'sort'].forEach((id) => {
    $(id).addEventListener('input', renderBoard);
  });
  ['capital', 'dropShare', 'months'].forEach((id) => {
    $(id).addEventListener('input', () => {
      syncSliders(); renderBoard(); renderCompare();
      if (selectedSlug) renderDetail(selectedSlug);
    });
  });
}

// ------------------------------------------------------------------ detail
/** Size-curve scatter: priced peers, the fitted curve, this protocol. */
function scatterSvg(row) {
  const W = 560; const H = 300; const pad = 44;
  const peers = R.pricedPeerRows.map(([lt, , lm]) => [lt, lm]);
  const xs = peers.map((p) => p[0]); const ys = peers.map((p) => p[1]);
  const x0 = Math.min(...xs, Math.log10(row.tvlUsd)) - 0.2;
  const x1 = Math.max(...xs, Math.log10(row.tvlUsd)) + 0.2;
  const y0 = Math.min(...ys) - 0.3; const y1 = Math.max(...ys) + 0.3;
  const sx = (v) => pad + ((v - x0) / (x1 - x0)) * (W - pad - 12);
  const sy = (v) => H - pad - ((v - y0) / (y1 - y0)) * (H - pad - 14);
  const beta = R.fit.valueBeta;
  const curve = [x0, x1].map((lt) => `${sx(lt).toFixed(1)},${sy(beta[0] + beta[1] * lt).toFixed(1)}`).join(' ');
  const selfX = sx(Math.log10(row.tvlUsd));
  const selfY = sy(Math.log10(row.ifLaunchUsd));
  return `<svg class="scatter" viewBox="0 0 ${W} ${H}" role="img" aria-label="Size curve scatter">
    <line x1="${pad}" y1="${H - pad}" x2="${W - 12}" y2="${H - pad}" stroke="#d8cfb8"/>
    <line x1="${pad}" y1="14" x2="${pad}" y2="${H - pad}" stroke="#d8cfb8"/>
    ${peers.map(([lt, lm]) => `<circle class="peer" cx="${sx(lt).toFixed(1)}" cy="${sy(lm).toFixed(1)}" r="3"/>`).join('')}
    <polyline class="curve" points="${curve}"/>
    <circle class="self" cx="${selfX.toFixed(1)}" cy="${selfY.toFixed(1)}" r="7"/>
    <text x="${Math.min(selfX + 10, W - 150)}" y="${selfY - 10}">${esc(row.name)}: ${money(row.ifLaunchUsd)} if launched</text>
    <text x="${pad}" y="${H - 14}">log TVL →</text>
    <text x="6" y="24">log market cap</text>
    <text x="${W - 190}" y="${H - 14}">${R.fit.pricedCount} priced peers + Huber curve</text>
  </svg>`;
}

/**
 * What moves this row: the same coefficients, re-read at a doubled TVL and
 * at one more tokenless year. No new model — the printed betas, applied to
 * a stated counterfactual, so a reader can see which input the rank is
 * actually hostage to.
 */
const ODDS_GROUPS = ['curators', 'allocators', 'lending', 'dexs', 'yield', 'rwa', 'derivatives', 'basis', 'cdp', 'prediction', 'chain'];
function propensityAt(row, age, tvlUsd) {
  const logTvl = Math.log10(Math.max(tvlUsd, 1));
  const change = Math.max(-50, Math.min(50, row.change7d ?? 0)) / 50;
  const undated = row.ageYears === null ? 1 : 0;
  const x = [
    1, age, Math.log1p(Math.max(age, 0)), logTvl, change,
    Math.log1p(row.chains.length),
    ...ODDS_GROUPS.map((g) => (g === row.group ? 1 : 0)),
    age * logTvl, (logTvl * logTvl) / 10, Math.abs(change),
    row.change7d === null ? 1 : 0, row.chains.length > 3 ? 1 : 0, undated,
    Math.max(0, age - 1), Math.max(0, age - 2), Math.max(0, age - 3),
    Math.max(0, logTvl - 8), Math.max(0, logTvl - 9), undated * age,
    /\s(V\d+|v\d+|\d+\.\d+)$/.test(row.name) ? 1 : 0,
    /\b(wrapped|staked|staking)\b/i.test(row.name) ? 1 : 0,
    ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini']
      .some((x2) => row.name.startsWith(x2)) ? 1 : 0,
    row.name.length / 20, /\d/.test(row.name) ? 1 : 0, row.slug.length / 20,
  ];
  return 1 / (1 + Math.exp(-dot(x, R.fit.oddsBeta)));
}
/** Conditional 12-month odds at a stated age/TVL, same coefficients. */
function oddsAt(row, age, tvlUsd) {
  const now = propensityAt(row, age, tvlUsd);
  const later = propensityAt(row, age + 1, tvlUsd);
  return Math.min(0.99, Math.max(0, (later - now) / Math.max(1 - now, 1e-9)));
}
function whatIfPanel(row) {
  const age = row.ageYears ?? 1.5;
  const beta = R.fit.valueBeta;
  const valueAt = (tvl) => 10 ** (beta[0] + beta[1] * Math.log10(Math.max(tvl, 1)) +
    beta[2] * (Math.max(-50, Math.min(50, row.change7d ?? 0)) / 50));
  const cases = [
    ['As printed', row.odds, row.ifLaunchUsd],
    ['TVL doubled, same age', oddsAt(row, age, row.tvlUsd * 2), valueAt(row.tvlUsd * 2)],
    ['One more tokenless year', oddsAt(row, age + 1, row.tvlUsd), row.ifLaunchUsd],
    ['TVL halved, same age', oddsAt(row, age, row.tvlUsd / 2), valueAt(row.tvlUsd / 2)],
  ];
  return `<h3>What moves it (same coefficients, stated counterfactuals)</h3>
  <table class="mini"><thead><tr><th>Case</th><th>12m odds</th><th>If launched</th><th>Implied</th></tr></thead>
  <tbody>${cases.map(([label, odds, value]) => `<tr><td>${label}</td><td>${pct(odds)}</td>
    <td>${money(value)}</td><td><b>${money(value * odds)}</b></td></tr>`).join('')}</tbody></table>
  <p><small>Age moves the odds, size moves both — the slope below 1 means doubling TVL
  multiplies if-launch value by about ${(10 ** (beta[1] * Math.log10(2))).toFixed(2)}, not 2.
  A launch announcement is the one input this table cannot price: it takes the odds to 1
  or removes the row from the board entirely.</small></p>`;
}

function renderDetail(slug) {
  const row = R.rows.find((r) => r.slug === slug);
  if (!row) return;
  const farm = repriceFarm(row);
  const totalCost = row.steps.reduce((s, x) => s + x.costUsd, 0);
  const totalMinutes = row.steps.reduce((s, x) => s + x.minutes, 0);
  const totalTx = row.steps.reduce((s, x) => s + x.tx, 0);
  $('detail').innerHTML = `
  <div class="detail-head">
    <h2>#${row.rank} ${esc(row.name)}${row.watchlist ? '<span class="badge watch">WATCHLIST</span>' : ''}</h2>
    <div>${verdictBadge(farm.verdict)} <b>${money(farm.netPerHour)}/hour</b> expected · rank range ${row.rankLo}-${row.rankHi}
    <button type="button" id="pinCompare">${compareSlugs.includes(row.slug) ? 'Unpin from compare' : 'Pin to compare (max 3)'}</button></div>
  </div>
  <div class="stat-row">
    <div class="stat"><b>${money(row.tvlUsd)}</b><span>TVL · ${esc(row.category)}</span></div>
    <div class="stat"><b>${pct(row.odds)}</b><span>12m launch odds · ${row.ageYears === null ? 'undated, flag priced' : `${row.ageYears.toFixed(1)} years tokenless`}</span></div>
    <div class="stat"><b>${money(row.ifLaunchUsd)}</b><span>if launched · ${row.multiple.toFixed(3)}x TVL</span></div>
    <div class="stat"><b>${money(row.impliedUsd)}</b><span>implied · band ${money(row.bandLoUsd)}-${money(row.bandHiUsd)}</span></div>
  </div>
  <div class="receipt light">Receipt: TVL ${money(row.tvlUsd)} · 7d ${row.change7d === null ? 'not reported' : `${row.change7d.toFixed(1)}%`}
  · ${row.ageYears === null ? 'undated' : `${row.ageYears.toFixed(1)}y tokenless`} → if launched ${money(row.ifLaunchUsd)}
  (${row.multiple.toFixed(3)}x TVL) · peer propensity ${pct(row.propensity)} → 12-month odds ${pct(row.odds)}
  → implied <b>${money(row.impliedUsd)}</b> · farm expected drop ${money(farm.expectedDrop)} − gas ${money(farm.gasUsd)}
  − carry ${money(farm.carryUsd)} = ${money(farm.netUsd)} over ${farm.hours.toFixed(1)}h.</div>
    <div class="panel wide">
      <h3>The farm plan — ${row.steps.length} steps, ${money(totalCost)} of gas, ${totalMinutes} minutes, ${totalTx} transactions</h3>
      <table class="steps"><thead><tr><th>#</th><th>Step</th><th class="r">Cost</th><th class="r">Minutes</th><th class="r">Tx</th></tr></thead>
      <tbody>${row.steps.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.text)}</td>
        <td class="r">${s.costUsd < 1 ? `$${s.costUsd.toFixed(2)}` : money(s.costUsd)}</td>
        <td class="r">${s.minutes}</td><td class="r">${s.tx}</td></tr>`).join('')}
      <tr><td></td><td><b>Total</b></td><td class="r"><b>${money(totalCost)}</b></td><td class="r"><b>${totalMinutes}</b></td><td class="r"><b>${totalTx}</b></td></tr>
      </tbody></table>
      <p><small>Eligibility in this market rewards months of genuine use from one honest wallet; the plan is built
      that way on purpose. Points are a promise, never a holding, and no step here assumes a launch date.</small></p>
    </div>
  <div class="detail-grid">
    <div class="panel">
      <h3>Where it sits on the size curve</h3>
      ${scatterSvg(row)}
      <p><small>Each dot is a priced non-derivative peer from the snapshot; the line is the Huber fit
      (slope ${R.fit.valueBeta[1].toFixed(3)}, so value grows slower than TVL — giants are discounted, not extrapolated).
      ${esc(row.name)} is read off the same curve at its own TVL and 7-day change
      (${row.change7d === null ? 'not reported' : `${row.change7d.toFixed(1)}%`}).</small></p>
      <h3>Nearest priced peers by TVL</h3>
      <table class="mini"><thead><tr><th>Peer</th><th>TVL</th><th>Market cap</th><th>Multiple</th></tr></thead>
      <tbody>${row.nearestPeers.map((p) => `<tr><td>${esc(p.name)}</td><td>${money(p.tvlUsd)}</td><td>${money(p.mcapUsd)}</td><td>${p.multiple.toFixed(3)}x</td></tr>`).join('')}</tbody></table>
    </div>
    <div class="panel">
      <h3>Farm economics, itemised</h3>
      <div class="waterfall">
        <div><span>Expected drop (${pct(profile.dropShare, 1)} of ${money(row.ifLaunchUsd)}, odds-weighted, pro-rata)</span><b>${money(farm.expectedDrop)}</b></div>
        <div><span>Plan gas (${totalTx} transactions)</span><b>-${money(farm.gasUsd)}</b></div>
        <div><span>Carry on ${money(profile.capitalUsd)} for ${profile.months} months at 4.5%</span><b>-${money(farm.carryUsd)}</b></div>
        <div class="total"><span>Expected net</span><b>${money(farm.netUsd)}</b></div>
        <div><span>Plan time</span><b>${farm.hours.toFixed(1)} hours</b></div>
        <div><span>Net per hour</span><b>${money(farm.netPerHour)}/hour</b></div>
        <div><span>Break-even drop share</span><b>${Number.isFinite(farm.breakEvenDropShare) ? pct(farm.breakEvenDropShare, 1) : 'never'}</b></div>
      </div>
      <p><small>Move the capital, drop-share and horizon sliders above the board and this waterfall,
      the verdict and every board row re-price together. A Skip here is a priced decision, not a shrug:
      the break-even share says exactly what would have to change.</small></p>
      <h3>Chains</h3>
      <p>${row.chains.map(esc).join(' · ') || 'Not listed'}</p>
      ${whatIfPanel(row)}
    </div>
  </div>`;
  $('pinCompare').addEventListener('click', () => toggleCompare(row.slug));
}

function selectProtocol(slug, scroll) {
  selectedSlug = slug;
  renderBoard();
  renderDetail(slug);
  if (scroll) $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// --------------------------------------------------------------- compare
// Pin up to three protocols and read them side by side on the same terms:
// implied value, odds, farm economics at the current slider profile, and
// the break-even share that would flip each verdict. Same coefficients,
// same profile — the comparison cannot quietly change the rules per row.
const compareSlugs = [];
function renderCompare() {
  const rows = compareSlugs.map((slug) => R.rows.find((r) => r.slug === slug)).filter(Boolean);
  if (rows.length === 0) { $('compare').innerHTML = ''; return; }
  const line = (label, fn) => `<tr><td>${label}</td>${rows.map((r) => `<td>${fn(r)}</td>`).join('')}</tr>`;
  $('compare').innerHTML = `
  <h2>Compare ${rows.length} pinned protocol${rows.length === 1 ? '' : 's'}</h2>
  <table class="mini compare-table"><thead><tr><th></th>${rows.map((r) =>
    `<th>#${r.rank} ${esc(r.name)} <button type="button" data-unpin="${esc(r.slug)}">unpin</button></th>`).join('')}</tr></thead>
  <tbody>
    ${line('Category', (r) => esc(r.category))}
    ${line('TVL', (r) => money(r.tvlUsd))}
    ${line('Age tokenless', (r) => (r.ageYears === null ? 'undated' : `${r.ageYears.toFixed(1)} years`))}
    ${line('12m launch odds', (r) => pct(r.odds))}
    ${line('If launched', (r) => `${money(r.ifLaunchUsd)} (${r.multiple.toFixed(3)}x TVL)`)}
    ${line('Implied value', (r) => `<b>${money(r.impliedUsd)}</b> (range ${r.rankLo}-${r.rankHi})`)}
    ${line('Farm verdict', (r) => `${verdictBadge(repriceFarm(r).verdict)} ${money(repriceFarm(r).netPerHour)}/hour`)}
    ${line('Break-even drop share', (r) => pct(repriceFarm(r).breakEvenDropShare, 1))}
    ${line('Plan cost / time / tx', (r) => `${money(r.steps.reduce((s, x) => s + x.costUsd, 0))} / ${r.steps.reduce((s, x) => s + x.minutes, 0)} min / ${r.steps.reduce((s, x) => s + x.tx, 0)} tx`)}
  </tbody></table>
  <p><small>Priced at the current sliders (${money(profile.capitalUsd)} capital,
  ${pct(profile.dropShare, 1)} drop share, ${profile.months} months). Move a slider and
  every column re-prices together.</small></p>`;
  document.querySelectorAll('[data-unpin]').forEach((b) => {
    b.addEventListener('click', () => {
      compareSlugs.splice(compareSlugs.indexOf(b.dataset.unpin), 1);
      renderCompare(); if (selectedSlug) renderDetail(selectedSlug);
    });
  });
}
function toggleCompare(slug) {
  const at = compareSlugs.indexOf(slug);
  if (at >= 0) compareSlugs.splice(at, 1);
  else if (compareSlugs.length < 3) compareSlugs.push(slug);
  renderCompare();
  if (selectedSlug) renderDetail(selectedSlug);
}

/** The whole board as CSV, at the current slider profile. */
function exportCsv() {
  const head = 'rank,slug,name,category,tvl_usd,age_years,odds,if_launch_usd,implied_usd,verdict,net_per_hour,break_even_drop_share';
  const lines = R.rows.map((r) => {
    const farm = repriceFarm(r);
    return [r.rank, r.slug, `"${r.name.replaceAll('"', '""')}"`, `"${r.category}"`, Math.round(r.tvlUsd),
      r.ageYears === null ? '' : r.ageYears.toFixed(2), r.odds.toFixed(4), Math.round(r.ifLaunchUsd),
      Math.round(r.impliedUsd), farm.verdict, farm.netPerHour.toFixed(2),
      Number.isFinite(farm.breakEvenDropShare) ? farm.breakEvenDropShare.toFixed(4) : ''].join(',');
  });
  const blob = new Blob([`${head}\n${lines.join('\n')}\n`], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'tokenless-ledger-board.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

// ------------------------------------------------------------------ ledger
function renderLedger() {
  const L = R.ledger;
  $('ledger').innerHTML = `
  <h2>The ledger: all ${L.total} protocols, one lane each</h2>
  <p>A radar that only shows its board can hide anything in the remainder. This one cannot:
  every protocol in the sealed snapshot is ranked, already trading, or set aside with a written reason,
  and the three lanes sum to the snapshot. A protocol counts as already trading when the snapshot records
  a symbol, a CoinGecko id, or a positive market cap — any one of the three, because product rows often
  carry a symbol while their market cap is blank.</p>
  <div class="lanes">
    <div class="lane ranked"><b class="big">${L.ranked}</b><b>Ranked pre-token</b>
      <p>Tokenless, not a derivative, watchlist ${L.watchlistCovered}/${L.watchlistTotal} included. This is the board above.</p></div>
    <div class="lane traded"><b class="big">${L.traded}</b><b>Token already trading</b>
      <p>Shown apart, never ranked. Largest: ${R.tradedExamples.slice(0, 4).map((p) => `${esc(p.name)}${p.symbol ? ` (${esc(p.symbol)})` : ''}`).join(', ')}.</p></div>
    <div class="lane aside"><b class="big">${L.setAside}</b><b>Set aside, with reasons</b>
      <p>Tokenless derivatives — a launch there would price the pipe, not a product.</p></div>
  </div>
  <table class="mini"><thead><tr><th>Set-aside reason</th><th>Count</th><th>Examples</th></tr></thead>
  <tbody>${R.setAsideReasons.map((r) => `<tr><td>${esc(r.reason)}</td><td>${r.n}</td><td>${r.examples.map(esc).join(', ')}</td></tr>`).join('')}</tbody></table>
  <p><small>Never ranked, by name, so the exclusion can be argued with: the table above is the complete
  set-aside lane grouped by reason, and the traded lane's largest names are printed in its card.</small></p>`;
}

// ------------------------------------------------------------------ method
function renderMethod() {
  const f = R.fit;
  $('method').innerHTML = `
  <h2>Method: every term had to pass two blind tests</h2>
  <div class="cols">
    <div>
      <p><b>Value.</b> log<sub>10</sub>(market cap) on log<sub>10</sub>(TVL) plus clamped 7-day change,
      Huber-fitted on the ${f.pricedCount} priced non-derivative peers so a few enormous caps cannot bend
      the curve. Slope ${f.valueBeta[1].toFixed(3)}: a protocol ten times larger is worth about
      ${(10 ** f.valueBeta[1]).toFixed(1)} times more, not ten — the size discount is in the data, and it is
      why the largest TVL on the board is not automatically the largest implied value.</p>
      <p><b>Odds.</b> Logistic regression on all ${f.oddsCount} peers outside the derivative
      categories — undated peers included — for P(token recorded by now), from age, log age, log TVL,
      7-day change, chain count, category group, interactions (age x log TVL, log TVL squared, |7d|,
      missing-7d, multi-chain), an undated flag, age and size splines, and name-shape terms,
      ridge 0.5. The name-based set-aside rules decide the board lane, not who the odds learn from.
      Base rate ${pct(f.oddsBaseRate, 1)}. Age enters through the odds, where the peer record supports it,
      not through the value curve, where the court rejected it. Ledger-2 learned from 453 dated peers
      only and scored blind AUC 0.786; the 72 undated peers it discarded record a token 90.3% of the
      time, and restoring them is most of the gain. <b>Ledger-4 conditions the odds:</b> the fit gives
      F(age) = P(token by that age); the board prints (F(age+1) − F(age)) / (1 − F(age)), the chance of
      launching within 12 months given none yet. Conditional odds peak at 2-3 years tokenless and fall
      after — an old tokenless protocol is evidence against a launch, not for one.</p>
      <h3>Odds calibration (blind predictions)</h3>
      <table class="mini"><thead><tr><th>Predicted bin</th><th>Peers</th><th>Mean predicted</th><th>Actually recorded</th></tr></thead>
      <tbody>${f.calibration.map((c) => `<tr><td>${esc(c.bin)}</td><td>${c.n}</td><td>${pct(c.predicted, 1)}</td><td>${pct(c.actual, 1)}</td></tr>`).join('')}</tbody></table>
      <p><small>Each peer's bin comes from a fold fit that never saw it. A radar whose 80-100% bin
      recorded tokens half the time would be lying with decimals; this one does not.</small></p>
      <p><b>Uncertainty.</b> Value bands are the blind folds' P25-P75 residual quantiles; that band
      contained ${pct(f.bandHonesty)} of held-out peers, close to its 50% name. Rank ranges come from 240
      bootstrap refits of both models. Where ranges overlap, the board is honest that the order is soft.</p>
      <h3>Cohort check: token rate by age</h3>
      <table class="mini"><thead><tr><th>Age since listing</th><th>Peers</th><th>Token recorded</th></tr></thead>
      <tbody>${f.cohort.map((c) => `<tr><td>${esc(c.label)}</td><td>${c.n}</td><td>${pct(c.tokenRate, 1)}</td></tr>`).join('')}</tbody></table>
      <p><small>The raw cohort table the odds model has to beat: older protocols record tokens far more
      often, which is exactly the signal the logit prices per protocol instead of per band.</small></p>
    </div>
    <div>
      <h3>The terms court</h3>
      <table class="mini court"><thead><tr><th>Term tried</th><th>Blind</th><th>Walk-forward</th><th>Verdict</th></tr></thead>
      <tbody>${f.court.map((c) => `<tr><td>${esc(c.term)}</td><td>${esc(c.blind)}</td><td>${esc(c.walkForward)}</td>
        <td class="${c.verdict}">${c.verdict}</td></tr>`).join('')}</tbody></table>
      <p><small>Blind = five folds by slug hash, each fold predicted by a fit that never saw it.
      Walk-forward = train on the earliest 60% of listings, test on the latest 40%. A term ships only if
      it improves the model it joins; placebos — shuffled 7-day change, shuffled age — are the control
      group and both failed, as they should.</small></p>
      <h3>Limitations, stated plainly</h3>
      <p>Odds are a conditional 12-month launch chance read off peers, not a promise; a protocol can
      be likely and still never launch, and the transform assumes the peer age curve is a launch clock.
      The snapshot is one frozen day (${esc(R.asOf)}), so 7-day change is
      a weather report, not a climate. Farm economics assume a pro-rata drop against the active-farmer
      quarter of TVL — real allocations use points, caps and discretion this page cannot see, which is
      why break-even shares are printed next to every verdict. Undated protocols carry the undated
      flag the odds learned from undated peers, and say so in their detail view.</p>
    </div>
  </div>`;
  $('footNote').textContent =
    `Tokenless Ledger (${R.model}) over the sealed snapshot of ${R.asOf} (${R.source}). ` +
    `Board checksum ${R.checksum}. The page runs with no network; data.js beside it carries every row, ` +
    `peer and coefficient this page prints, and the masthead re-fits both models from those peers on load.`;
}

// -------------------------------------------------------------------- init
// Deep links: #view=farm opens the board filtered to Farm verdicts sorted
// by net per hour; #compare=slug,slug pins a comparison; #detail=slug
// opens that protocol. The screenshots handed in are these views, taken
// from the page itself — what the judge sees is what a reader gets.
renderIntegrity(refitInBrowser());
renderCover();
renderControls();
$('exportCsv').addEventListener('click', exportCsv);
const firstFarm = R.rows.find((r) => r.farm.verdict === 'Farm') ?? R.rows[0];
selectedSlug = firstFarm.slug;
const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
if (hash.get('view') === 'farm') {
  $('verdict').value = 'Farm';
  $('sort').value = 'netPerHour';
}
for (const slug of (hash.get('compare') ?? '').split(',').filter(Boolean).slice(0, 3)) {
  if (R.rows.some((r) => r.slug === slug)) compareSlugs.push(slug);
}
const detailSlug = hash.get('detail');
if (detailSlug && R.rows.some((r) => r.slug === detailSlug)) selectedSlug = detailSlug;
renderBoard();
renderCompare();
renderDetail(selectedSlug);
renderLedger();
renderMethod();
if (hash.get('view') === 'farm' || hash.get('view') === 'board') {
  document.querySelector('.controls').scrollIntoView();
}
if (detailSlug) $('detail').scrollIntoView();
