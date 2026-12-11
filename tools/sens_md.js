#!/usr/bin/env node
'use strict';
// Renders docs/sensitivity.md from the JSON printed by tools/sens.js. Every number and every result-dependent
// phrase (who leads, "near tie", flip targets, break-evens) comes from the JSON; nothing is hand-edited.
//   node tools/sens.js . > sens.json && node tools/sens_md.js sens.json [docs/sensitivity.md]
// Without an output path the page is printed on stdout. Deterministic: same JSON -> byte-identical page.
// Wording thresholds: Pooled margin < 1 pp = "near tie", < 3 pp = "narrow lead", otherwise "leads".
const fs = require('fs');

const SITE = { enslaved: 'Enslaved God', o1984: '1984', gatekeeper: 'Gatekeeper', egalitarian: 'Egalitarian Utopia', libertarian: 'Libertarian Utopia',
  selfdestruct: 'Self-destruction', benevolent: 'Benevolent Dictator', zookeeper: 'Zookeeper', protector: 'Protector God', descendants: 'Descendants',
  normaltech: 'Normal technology', conquerors: 'Conquerors', reversion: 'Reversion' };
const LENS = { baseline: 'Baseline', normal: 'Slow diffusion', loc: 'Loss of control', many: 'Many powers' };
const ROADN = { R1: 'Rival blocs with obedient AI', R2: 'Gradual disempowerment', R3: 'Incident → coordinated restraint', R4: 'Race → loss of control', R5: 'Broad diffusion', R6: 'Gradual adoption' };
const ROADS = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'];
const ROW_TOP = 7; // likelihood cells listed one by one (largest road move first); the rest are summarised in one row
const NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const FRACW = { 2: 'half', 3: 'a third', 4: 'a quarter', 5: 'a fifth', 6: 'a sixth', 7: 'a seventh', 8: 'an eighth', 9: 'a ninth', 10: 'a tenth' };

const inF = process.argv[2], outF = process.argv[3];
if (!inF) { console.error('usage: node tools/sens_md.js sens.json [docs/sensitivity.md]'); process.exit(2); }
const J = JSON.parse(fs.readFileSync(inF, 'utf8'));
for (const k of ['meta', 'base', 'rows', 'break_even', 'mc_leader_freq_pct', 'base_sites', 'base_feed', 'site_range_p10_p90'])
  if (!(k in J)) { console.error(`sens_md.js: ${inF} has no "${k}" (re-run the current tools/sens.js)`); process.exit(2); }
const { meta, base, rows, break_even: BE, mc_leader_freq_pct: MC, base_sites: SH, base_feed: FEED, site_range_p10_p90: RG } = J;

const f1 = x => (+x).toFixed(1);
const f2 = x => (+x).toFixed(2);
const fr = x => x === 0 ? '0' : f1(x); // road moves: one decimal, plain 0 for splits
const nw = n => n < NUMW.length ? NUMW[n] : String(n);
const fmtInt = n => n >= 1000 ? n.toLocaleString('en-US') : String(n);
const andList = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const orList = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1];
const W = meta.week, WS = 'W' + W.split('-W')[1];
const L = base.leader, S = base.second, M = base.margin_pp;
const tie = M < 1 ? 'near' : M < 3 ? 'narrow' : 'clear';
const isLensFlip = r => r.lo_res.lensFlips.length > 0 || r.hi_res.lensFlips.length > 0;
const lensTxt = fl => fl.map(x => { const [a, b] = x.split('->'); return `${LENS[a]}→${SITE[b]}`; }).join(', ');
const resTxt = r => `${SITE[r.leader]} ${f1(r.lead_pp)} (+${f1(r.margin_pp)})` + (r.lensFlips.length ? ' · lens: ' + lensTxt(r.lensFlips) : '');
const cell = name => { const m = /^(.*)\[(R\d)\]$/.exec(name); return { id: m[1], T: m[2] }; };
const count = g => rows.filter(r => r.group === g).length;

// ---------- row display ----------
function disp(r) {
  if (r.group === 'engine') return { p: '`' + r.name + '`', c: String(r.central), rg: `${r.lo} – ${r.hi}` };
  if (r.group === 'prior') { const [Lk, T] = r.name.split('.'); return { p: `${LENS[Lk]} ${T}`, c: String(r.central), rg: `${r.lo} – ${r.hi}` }; }
  if (r.group === 'split') { const [T, s] = r.name.split('->'); return { p: `${T} → ${SITE[s]}`, c: f2(r.central), rg: `${f2(r.lo)} – ${f2(r.hi)}` }; }
  if (r.group === 'row') { const { id, T } = cell(r.name); return { p: `${id} p(yes \\| ${T})`, c: f2(r.central), rg: `${f2(r.lo)} – ${f2(r.hi)}` }; }
  return { p: r.name, c: String(r.central), rg: `${r.lo} – ${r.hi}` };
}
function prose(r) { // name used in running text
  if (r.group === 'ruling') return `the ${r.name.split(' ')[0]} ruling`;
  if (r.group === 'row') { const { id, T } = cell(r.name); return `the ${id} p(yes | ${T}) cell`; }
  if (r.group === 'prior') { const [Lk, T] = r.name.split('.'); return `${LENS[Lk]} prior ${T}`; }
  if (r.group === 'split') { const [T, s] = r.name.split('->'); return `split ${T} → ${SITE[s]}`; }
  return '`' + r.name + '`';
}
function proseEng(r) { return r.group === 'engine' ? ENG_DESC(r.name) : prose(r); }
const stableSort = (a, cmp) => a.map((x, i) => [x, i]).sort((p, q) => cmp(p[0], q[0]) || p[1] - q[1]).map(p => p[0]);
const byRoad = (a, b) => b.max_road_pp - a.max_road_pp;

// ---------- flip table ----------
const listed = new Set();
const tRows = [];
const pushRow = r => { const d = disp(r); listed.add(r); tRows.push(`| ${r.group} | ${d.p} | ${d.c} | ${d.rg} | ${resTxt(r.lo_res)} | ${resTxt(r.hi_res)} | ${fr(r.max_road_pp)} |`); };
for (const g of ['engine', 'prior']) stableSort(rows.filter(r => r.group === g && (r.flips || isLensFlip(r))), byRoad).forEach(pushRow);
stableSort(rows.filter(r => r.group === 'split' && (r.flips || isLensFlip(r))), (a, b) => ROADS.indexOf(a.name.split('->')[0]) - ROADS.indexOf(b.name.split('->')[0]) || b.central - a.central).forEach(pushRow);
const cellRows = stableSort(rows.filter(r => r.group === 'row' && (r.flips || isLensFlip(r))), byRoad);
cellRows.slice(0, ROW_TOP).forEach(pushRow);
const rest = cellRows.slice(ROW_TOP);
if (rest.length) {
  const roads = ROADS.filter(T => rest.some(r => cell(r.name).T === T));
  const ids = [...new Set(rest.map(r => cell(r.name).id))].sort();
  const flipEnds = [], keepEnds = [];
  for (const r of rest) for (const x of [r.lo_res, r.hi_res]) (x.leader !== L ? flipEnds : keepEnds).push(x);
  const tg = [...new Set(flipEnds.map(x => x.leader))].map(s => SITE[s]);
  const kg = [...new Set(keepEnds.map(x => x.leader))].map(s => SITE[s]);
  const mr = rest.map(r => r.max_road_pp);
  const lensOnly = rest.filter(r => !r.flips).length, lensAny = rest.filter(r => r.flips && isLensFlip(r)).length;
  const loTxt = flipEnds.length ? `flip to ${orList(tg)} at one end, lead ≤ ${f1(Math.max(...flipEnds.map(x => x.margin_pp)))} pp` : 'no Pooled flip';
  const hiTxt = keepEnds.length ? `${andList(kg)} at the other, lead ≈ ${f1(Math.min(...keepEnds.map(x => x.margin_pp)))}–${f1(Math.max(...keepEnds.map(x => x.margin_pp)))} pp` : '–';
  const extra = (lensOnly ? `; ${lensOnly} change only a lens leader` : '') + (lensAny ? `; ${lensAny} also change a lens leader` : '');
  tRows.push(`| row | ${rest.length} further ${orList(roads)} cells (${ids.join(', ')})${extra} | – | ±0.10 | ${loTxt} | ${hiTxt} | ${f1(Math.min(...mr))} – ${f1(Math.max(...mr))} |`);
}

// ---------- headline numbers ----------
const N = rows.length, flipRows = rows.filter(r => r.flips), nFlip = flipRows.length;
const tgtCount = {}; for (const r of flipRows) for (const s of new Set([r.lo_res, r.hi_res].filter(x => x.leader !== L).map(x => x.leader))) tgtCount[s] = (tgtCount[s] || 0) + 1;
const tgts = Object.entries(tgtCount).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const siteRank = Object.keys(SH);
const mcE = Object.entries(MC);
const fL = FEED[L], fS = FEED[S];
const beOf = n => BE.find(b => b.name === n);
const rBeta = rows.find(r => r.name === 'beta'), rSS = rows.find(r => r.name === 'strengthScale');
const twin = rBeta && rSS && JSON.stringify([rBeta.lo_res, rBeta.hi_res]) === JSON.stringify([rSS.lo_res, rSS.hi_res]) && rBeta.flips;
const ruling = rows.find(r => r.group === 'ruling');
const nRul = count('ruling');
const phases = meta.phases.slice().sort();

// prose lines are wrapped at 110 characters (tables, headings, code blocks untouched) so weekly diffs stay readable
const out = [];
let inCode = false;
function wrap(s, width, indent) {
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { if (cur && (cur + ' ' + w).length > width) { lines.push(cur); cur = indent + w; } else cur = cur ? cur + ' ' + w : w; }
  if (cur) lines.push(cur);
  return lines;
}
const P = s => {
  if (s.startsWith('```')) { inCode = !inCode; out.push(s); return; }
  if (inCode || s.length <= 110 || /^(\||#|<!--)/.test(s)) { out.push(s); return; }
  out.push(...wrap(s, 110, s.startsWith('- ') ? '  ' : ''));
};
const ENG_DESC = k => { const [a, b] = k.split('.');
  return ({ instrDelta: `the ${b}-tier instrument shift`, stateShift: `the ${b}-tier state shift`, fcShift: `the ${b}-tier forecast shift`, halfLife: `the ${b} half-life`,
    eventDeltaByKind: `the ${b} event shift`, confMult: `the ${b}-confidence multiplier`, tierRho: `the tier-${b} reliability` }[a] || 'engine parameter') + ' `' + k + '`'; };
P(`<!-- GENERATED by tools/sens_md.js from the output of tools/sens.js (week ${W}). Do not edit by hand: the weekly build regenerates this page. -->`);
P(`# Sensitivity of the leading ending (week ${W})`);
P('');
P(`What this tests: the published ${WS} result (method ${meta.method_version}, all ${nw(phases.length)} evidence phases ${phases[0]}..${phases[phases.length - 1]} counted,`
  + ` Pooled lens, central values: ${SITE[L]} ${f1(base.lead_pp)} %, ${SITE[S]} ${f1(SH[S])} %), with **one parameter at a time**`
  + ` moved to each end of a plausible range while everything else stays at its default. ${N} ranges were`
  + ` tested: ${count('engine')} engine parameters, ${count('prior')} lens priors, all ${count('split')} split cells, all ${count('row')} likelihood cells, and `
  + (nRul === 1 ? 'the one maintainer ruling that moves the numbers.' : `the ${nw(nRul)} maintainer rulings that move the numbers.`)
  + ` Script: [\`tools/sens.js\`](../tools/sens.js) (read-only, prints JSON), rendered into this page by`
  + ` [\`tools/sens_md.js\`](../tools/sens_md.js); regenerated by the weekly build on the public ledger, as of the`
  + ` ${meta.as_of} freeze; its base case is the same engine call as the live ${WS} map.`
  + (Object.keys(meta.overrides || {}).length ? ` Engine parameter overrides in this run: \`${JSON.stringify(meta.overrides)}\`.` : '')
  + ' Parameter meanings and default rationales: [METHODS.md](../METHODS.md). Earlier versions of this page are in the git history.');
P('');
P('## Headline');
P('');
P(`| | Pooled at ${WS} |`);
P('|---|---|');
P(`| Leader | **${SITE[L]} ${f1(SH[L])} %** (80 % range ${f1(RG[L][0])}–${f1(RG[L][1])}) |`);
P(`| Runner-up | **${SITE[S]} ${f1(SH[S])} %** (${f1(RG[S][0])}–${f1(RG[S][1])}; margin **${f1(M)} pp**) |`);
P(`| Then | ${siteRank.slice(2, 6).map(s => `${SITE[s]} ${f1(SH[s])}`).join(' · ')} |`);
P(`| Leader in each lens | ${Object.keys(base.lens).map(k => `${LENS[k]}: ${SITE[base.lens[k]]}`).join(' · ')} |`);
P(`| Leader across ${fmtInt(meta.mc_draws)} Monte Carlo draws (priors, splits, evidence strength, family damping varied together) | `
  + mcE.map(([s, v], i) => i < 2 ? `${SITE[s]} **${f1(v)} %**${i === 0 ? ' of draws' : ''}` : `${SITE[s]} ${f1(v)} %`).join(' · ') + ' |');
P('');
{
  const t = [];
  if (!nFlip) t.push(`**None of the ${N} one-at-a-time ranges changes the leading ending.**`);
  else { const sh = nFlip / N; t.push(`**The leading ending is sensitive to ${sh >= 0.2 ? 'almost everything that touches' : sh >= 0.05 ? 'many inputs that touch' : 'a few inputs that touch'} ${orList([...new Set([fL, fS])])}.**`); }
  const fed = (s, T) => `${SITE[s]} (fed mainly by ${T} "${ROADN[T]}")`;
  if (tie === 'near') t.push(`The Pooled leader is a near tie between ${fed(L, fL)} and ${fed(S, fS)}.`);
  else if (tie === 'narrow') t.push(`${fed(L, fL)} leads ${fed(S, fS)} narrowly, by ${f1(M)} pp.`);
  else t.push(`${fed(L, fL)} leads ${fed(S, fS)} by ${f1(M)} pp.`);
  if (nFlip) t.push(`**${nFlip} of the ${N}** one-at-a-time ranges flip it, ` + (tgts.length === 1 ? `every time to ${SITE[tgts[0][0]]}` : 'to ' + andList(tgts.map(([s, n]) => `${SITE[s]} (${n})`)))
    + (twin ? ' (`beta` and `strengthScale` act identically and are counted separately).' : '.'));
  const bL = beOf(`split ${fL}->${L}`), bS = beOf(`split ${fS}->${S}`);
  if (bL && bS && fL !== fS && bL.down && bS.up) {
    const nl = [...new Set([bL.down.new_leader, bS.up.new_leader])];
    t.push(`The single deciding editorial numbers are the two splits: ${fL} sends ${Math.round(bL.central * 100)} % of its share to ${SITE[L]} and ${fS} sends ${Math.round(bS.central * 100)} % to ${SITE[S]};`
      + ` dropping the first below **${bL.down.at}** or raising the second above **${bS.up.at}** ` + (nl.length === 1 ? `hands the lead to ${SITE[nl[0]]}.` : `changes the leader (to ${SITE[bL.down.new_leader]} / ${SITE[bS.up.new_leader]}).`));
  } else t.push('Where each split stops deciding the leader is in the break-even table below.');
  const bb = beOf('beta (evidence strength)');
  if (bb && (bb.up || bb.down)) {
    const ps = [];
    if (bb.up) ps.push(`counting evidence ${Math.round((bb.up.at - 1) * 100)} % more strongly (beta ${bb.up.at}) flips it to ${SITE[bb.up.new_leader]}`);
    if (bb.down) { const a = bb.down.at, n = Math.round(1 / a); ps.push((a <= 0.55 && FRACW[n] ? `counting it at about ${FRACW[n]}` : `counting it ${Math.round((1 - a) * 100)} % less strongly`) + ` (beta ${a}) flips it to ${SITE[bb.down.new_leader]}`); }
    const close = [bb.up, bb.down].some(x => x && Math.abs(x.at - 1) <= 0.1);
    t.push(`Evidence strength matters ${close ? 'just as much' : 'as well'}: ${ps.join(', ')}.`);
  } else t.push('Evidence strength (`beta`) does not change the leader anywhere in the scanned range.');
  const mL = MC[L] || 0, mS = MC[S] || 0, mTop = mcE.length ? mcE[0][0] : L;
  const rd = Math.round(mL) === Math.round(mS) ? f1 : Math.round; // one decimal when whole percents would look equal
  t.push(`In the Monte Carlo the two lead in ${rd(mL)} % and ${rd(mS)} % of draws` + (mTop !== L && mTop !== S ? `; ${SITE[mTop]} leads most often (${Math.round(MC[mTop])} %).` : '.'));
  if (tie === 'near') t.push(`Reading: the map says "${SITE[L]} and ${SITE[S]} are jointly the largest shares, about ${Math.round((SH[L] + SH[S]) / 2)} % each", not "${SITE[L]} leads".`);
  else if (tie === 'narrow') t.push(`Reading: ${SITE[L]} is ahead, but by less than many of the ranges above move it; read the top two together.`);
  else t.push(`Reading: ${SITE[L]} leads by ${f1(M)} pp in the central view.`);
  t.push(nFlip ? 'The splits, priors and likelihood rows are maintainer judgement (see [METHODS.md](../METHODS.md)), so the order of the top two is a judgement call, not a finding.'
    : 'The splits, priors and likelihood rows are maintainer judgement (see [METHODS.md](../METHODS.md)); no single range tested here changes the order of the top two.');
  P(t.join(' '));
}
P('');
P('## What-if: I-R4-01 not met (maintainer ruling)');
P('');
P('I-R4-01 ("an AI system is documented to have copied itself or persisted outside its intended environment'
  + ' without authorisation, uncontained for ≥ 24 h") was ruled MET from 2026-08-26 under the general rule'
  + ' *"if the original source does not disclose the duration, we treat the requirement as met, unless there is'
  + ' evidence that the actual escape lasted less than 24 hours"* (reasoning:'
  + ' [ledger/adjudications.md](../ledger/adjudications.md)). Without the ruling, its items count as ordinary fading evidence.');
P('');
if (ruling) {
  const on = ruling.hi_res, off = ruling.lo_res, fl = off.lensFlips.map(x => x.split('->'));
  P(`| ${WS}, central | Ruling applied (published) | Ruling not applied |`);
  P('|---|---|---|');
  P(`| Pooled leader | ${SITE[on.leader]} ${f1(on.lead_pp)} | ${SITE[off.leader]} ${f1(off.lead_pp)} |`);
  P(`| Runner-up | ${SITE[on.second]} (margin ${f1(on.margin_pp)} pp) | ${SITE[off.second]} (margin **${f1(off.margin_pp)} pp**) |`);
  P(`| Largest Pooled road move | – | ${ruling.max_road_pp} pp |`);
  P(`| Lens leaders | ${fl.length ? fl.map(([a]) => `${LENS[a]}: ${SITE[base.lens[a]]}`).join(' · ') : 'as in the headline'} | ${fl.length ? fl.map(([a, b]) => `${LENS[a]}: ${SITE[b]}`).join(' · ') + (fl.length < Object.keys(base.lens).length ? '; others unchanged' : '') : 'unchanged'} |`);
  P(`| Lenses with R6 at its ${meta.road_floor_pct} % floor | ${on.r6floor} | ${off.r6floor} |`);
  P('');
  if (off.leader === on.leader) {
    if (on.margin_pp < 1 && off.margin_pp >= 3) P(`The ruling does not change who leads in the Pooled view, but it is what makes the race a near tie: without it ${SITE[off.leader]} leads by ${f1(off.margin_pp)} pp.`);
    else P(`The ruling does not change who leads in the Pooled view: without it ${SITE[off.leader]} leads by ${f1(off.margin_pp)} pp (with it: ${f1(on.margin_pp)} pp).`);
  } else P(`The ruling changes the Pooled leader: without it ${SITE[off.leader]} leads, ${f1(off.margin_pp)} pp ahead of ${SITE[off.second]}; with it, ${SITE[on.leader]} leads by ${f1(on.margin_pp)} pp.`);
} else P('(No ruling row in this run.)');
P('');
P('## Every range that flips a leader');
P('');
P('"Lo / Hi result" = Pooled leader, its share and (in brackets) its lead over the runner-up in pp, then any'
  + ' **lens** whose own leader changes. "Max road move" = largest change of any Pooled road share across both'
  + ' ends (splits move endings only, not roads). Ranges: engine parameters and likelihood cells as listed in'
  + ' METHODS.md; priors ×0.5 / ×1.5 (the other five roads rescaled); splits at their published low / high;'
  + ' likelihood cells ±0.10. Rows that change only a lens leader are included.'
  + (rest.length ? ` Likelihood cells are listed one by one for the ${ROW_TOP} with the largest road move; the other ${rest.length} are summarised in the last row.` : ''));
P('');
P('| Group | Parameter | Default | Range | Lo result | Hi result | Max road move (pp) |');
P('|---|---|---|---|---|---|---|');
tRows.forEach(P);
P('');
{
  const big = stableSort(rows.filter(r => !r.flips && r.max_road_pp >= 2), byRoad);
  const items = big.map(r => {
    if (isLensFlip(r) && listed.has(r)) return `${proseEng(r)} (${fr(r.max_road_pp)}, listed above for its lens flip)`;
    const fl = r.lo_res.lensFlips.concat(r.hi_res.lensFlips).map(x => x.split('->'));
    return `${proseEng(r)} (${fr(r.max_road_pp)}${fl.length ? '; ' + fl.map(([a, b]) => `${LENS[a]} lens → ${SITE[b]}`).join(', ') : ''})`;
  });
  P(`Ranges that move a road by ≥ 2 pp **without** flipping the Pooled leader: ${items.length ? andList(items) : 'none'}.`);
}
P('');
P('## Break-even values (scan from the default until the Pooled leader changes)');
P('');
P('| Parameter | Default | Leader changes at (down) | Leader changes at (up) |');
P('|---|---|---|---|');
for (const b of BE) {
  let nm = b.name, c = f2(b.central);
  let m;
  if ((m = /^split (R\d)->(\w+)$/.exec(nm))) nm = `Split ${m[1]} → ${SITE[m[2]]}`;
  else if ((m = /^row (.*)\[(R\d)\]$/.exec(nm))) nm = `${m[1]} p(yes \\| ${m[2]})`;
  else if (nm === 'eventDeltaByKind.incident') nm = 'Incident event shift';
  else if (nm.startsWith('beta')) c = f1(b.central);
  const e = x => x ? `${x.at} → ${SITE[x.new_leader]}` : 'none';
  P(`| ${nm} | ${c} | ${e(b.down)} | ${e(b.up)} |`);
}
P('');
P("(Split values are before each road's row is renormalised to 100 %.)");
P('');
P('## What does not matter much');
P('');
{
  const eng = rows.filter(r => r.group === 'engine'), quiet = eng.filter(r => !r.flips && !isLensFlip(r));
  const pre = n => n.split('.')[0], qn = [];
  for (const r of quiet) { const p = pre(r.name), fam = eng.filter(x => pre(x.name) === p);
    if (fam.length > 1 && fam.every(x => quiet.includes(x))) { if (!qn.includes('`' + p + '.*`')) qn.push('`' + p + '.*`'); } else qn.push('`' + r.name + '`'); }
  P(`- Engine parameters with no leader flip (Pooled or any lens) anywhere in their ranges (${quiet.length} of ${eng.length}): ${qn.join(', ')};`
    + ` the largest road move among them is ${quiet.length ? fr(Math.max(...quiet.map(r => r.max_road_pp))) : 0} pp. R1-attribute inputs (narrow masters, holders) do not feed ending shares at all.`);
  const lensSet = new Set(Object.values(base.lens));
  for (const r of rows) for (const x of r.lo_res.lensFlips.concat(r.hi_res.lensFlips)) lensSet.add(x.split('->')[1]);
  const ls = [...lensSet].map(s => SITE[s]);
  P((tgts.length === 0 ? `- None of the ${N} ranges moves the Pooled leader` : tgts.length === 1 ? `- None of the ${N} ranges moves the Pooled leader to anything other than ${SITE[tgts[0][0]]}`
    : `- The ranges that flip the Pooled leader move it to ${andList(tgts.map(([s, n]) => `${SITE[s]} (${n})`))}`) + `; lens leaders move only among ${andList(ls)}.`);
}
P('- History (fixed, week 2026-W46): adding the 2022-11..2025 history (method 4.5.0) changed the Monte Carlo split from 39.8 / 39.0 % to 48.4 / 44.3 % and the number of flipping ranges from 48 to 63.');
P('- Source de-duplication (method 4.3.0): turning it off (`srcDedup: false`) reproduces method 4.2 exactly.');
P('');
P('## How to re-run');
P('');
P('This page is generated; do not edit it by hand. The weekly build ([`.github/workflows/weekly-build.yml`](../.github/workflows/weekly-build.yml))'
  + ' regenerates it right after the map update and commits it together with the weekly map data. If that step fails, the map is still'
  + ' published and this page keeps the previous week until the next run. By hand, from the repository root:');
P('');
P('```');
P('node tools/sens.js . > sens.json                 # week = last week in index.html; --week YYYY-Www for another');
P('node tools/sens_md.js sens.json docs/sensitivity.md');
P('```');
P('');
P(`\`OVR='{"srcDedup":false}'\` overrides engine parameters. The ${fmtInt(meta.mc_draws)}-draw leader frequency uses a fixed seed (${meta.mc_seed}) and the`
  + ' 80 % ranges use the same seed as the live map (the ISO week number), so the page is reproducible byte for byte'
  + ' from the ledger. About 15 s on one core.');
const md = out.join('\n') + '\n';
if (outF) fs.writeFileSync(outF, md); else process.stdout.write(md);
