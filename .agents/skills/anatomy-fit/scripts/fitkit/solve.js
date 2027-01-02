// Which value of a formula character to change, and by how much. Nothing here knows that "chin" moves the chin: every value is moved a little, the head is
// measured again, and the change is read off. So it stays right when the formulas change.
import { clean, get, item, range } from '../../../formula-character/scripts/formkit/params.js';
import { HEAD0 } from '../../../formula-character/scripts/formkit/finehead.js';
import { compare, style, BODY } from './compare.js';
import { fromFormula } from './formula.js';
import { measure } from './measure.js';
import { relations } from './relations.js';

const P = [['body', 'heads', 'head'], ['face', 'width', 'head'], ['face', 'jawW', 'head'], ['face', 'chin', 'head'], ['face', 'eyeLine', 'head'], ['face', 'back', 'head'],
  ['eye', 'w', 'eye'], ['eye', 'gap', 'eye'], ['eye', 'up', 'eye'], ['eye', 'dn', 'eye'], ['eye', 'tilt', 'eye'], ['eye', 'ir', 'eye'], ['nose', 'noseH', 'nose'], ['nose', 'noseW', 'nose'], ['nose', 'noseL', 'nose'], ['face', 'bridge', 'nose'], ['mouth', 'mw', 'mouth'], ['mouth', 'my', 'mouth'], ['face', 'lip', 'mouth'], ['face', 'chinOut', 'profile'], ['face', 'ear', 'ear'],
  ['body', 'legs', 'body'], ['body', 'arms', 'body']];
// numbers of the design itself, only in a file with sculpt.fine: a start, and how far they may go
const FINE = [['nose', 'nose', .5, 2], ['noseY', 'nose', .7, 1.35], ['bridge', 'nose', .3, 2.5], ['mouthY', 'mouth', .75, 1.35], ['mouth', 'mouth', .5, 2], ['lip', 'mouth', .5, 3], ['front', 'head', .85, 1.2], ['back', 'head', .85, 1.15], ['half', 'head', .85, 1.15], ['jaw', 'head', .85, 1.3]];
const copy = (x) => JSON.parse(JSON.stringify(x));
/** The values that may be moved: { id, part, a, b, get(raw), set(raw, v) }. */
export function levers(raw, { fine = true } = {}) {
  const m = clean(raw), L = []; for (const [g, k, part] of P) { const i = item(g, k); if (!i || (i.who === 'adult' && m.figure !== 'adult')) continue; const [a, b] = range(m, g, i); L.push({ id: `${g}.${k}`, part, a, b, step: i.s, get: (q) => { const c = clean(q); return c[g][k] ?? get(c, g, k); }, set: (q, v) => { const o = copy(q); (o[g] ||= {})[k] = v; return o; } }); }
  if (fine && m.sculpt?.fine) { const h0 = { ...HEAD0, ...m.sculpt.fine.head }; for (const [k, part, lo, hi] of FINE) { const jaw = k === 'jaw', s = jaw ? 1 : h0[k]; L.push({ id: jaw ? 'sculpt.fine.head.jaw の高さ' : `sculpt.fine.head.${k}`, part, design: true, a: Math.min(s * lo, s * hi), b: Math.max(s * lo, s * hi), get: (q) => jaw ? q.jawScale ?? 1 : ({ ...HEAD0, ...q.sculpt?.fine?.head })[k], set: (q, v) => { const o = copy(q); o.sculpt.fine.head ||= {}; if (jaw) { o.sculpt.fine.head.jaw = h0.jaw.map((r) => [r[0], r[1], r[2], +(r[3] * v).toFixed(4)]); o.jawScale = v; } else o.sculpt.fine.head[k] = v; return o; } }); } }
  return L;
}
const strip = (q) => { const o = copy(q); delete o.jawScale; return o; };
export const look = (raw, intent) => { const f = fromFormula(strip(raw)); return { f, cmp: compare(measure(f.marks, f.more), intent) }; };
/** Solves A x = b for a symmetric positive A. */
function chol(A, b) { const n = b.length, L = A.map((r) => r.slice()); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = L[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j]; } const y = [], x = []; for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i][k] * y[k]; y[i] = s / L[i][i]; } for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * x[k]; x[i] = s / L[i][i]; } return x; }
// A value that would break how parts stand to each other is not moved at all. Example: a nose can only come forward as far as its width carries it.
const TIED = { nose: ['nose.noseH', 'sculpt.fine.head.nose', 'face.bridge', 'sculpt.fine.head.bridge'], mouth: ['mouth.mw'], far: ['eye.gap'], tip: ['nose.noseH', 'face.chinOut'], ear: ['face.eyeLine'] };
export function solve(raw, intent, o = {}) {
  const ok = (q) => Object.fromEntries(relations(fromFormula(q), intent).map((r) => [r.key, r.ok])), was = ok(raw), held = []; let s = attempt(raw, intent, o);
  for (let i = 0; i < 2; i++) { const now = ok(s.raw), bad = Object.keys(TIED).filter((k) => was[k] !== false && now[k] === false && !held.some((h) => h.key === k)); if (!bad.length) break; for (const k of bad) held.push({ key: k, ids: TIED[k] }); s = attempt(raw, intent, { ...o, not: held.flatMap((h) => h.ids) }); }
  return { ...s, held, relations: { before: relations(fromFormula(raw), intent), after: relations(fromFormula(s.raw), intent) } };
}
/** parts: only these parts of the face, calm: how dear a change is (bigger: fewer and smaller changes). Gives { raw, steps: [{ id, from, to, effect }], before, after, left }. */
function attempt(raw0, intent, { parts = null, rounds = 7, calm = .25, fine = true, not = [], log = () => {} } = {}) {
  let raw = copy(raw0); const real = style(intent.style).judge === 'means', L = levers(raw, { fine }).filter((l) => (!parts || parts.includes(l.part)) && (real || l.id !== 'body.heads') && !not.includes(l.id)), child = clean(raw).figure !== 'adult', W = { head: 1.3, eye: 1.2, nose: 1, mouth: 1, ear: .6, profile: .5, ratio: .5, body: .5 };
  const own = (r) => !real && r.key === 'headB', first = look(raw, intent), known = new Set(first.cmp.rows.filter((r) => Number.isFinite(r.pull) || own(r)).map((r) => r.key)); // what can't be measured at the start gives no direction
  const start = Object.fromEntries(first.cmp.rows.map((r) => [r.key, r])), stay = (r) => { if (own(r)) { const a = start.headB.value, lo = Math.min(a, r.mean - 2 * r.sd), hi = Math.max(a, r.mean + 2 * r.sd); return { ...r, pull: Math.log(r.value / Math.min(hi, Math.max(lo, r.value))) * 10 }; } return intent.keep?.[r.key] && Number.isFinite(r.z) ? { ...r, pull: unit(start[r.key], r) } : r; }; // What is kept holds its place. The breadth of the head, by which a style is measured, may move inside the range of people, not further
  const pull = (cmp) => { const o = {}; for (const q of cmp.rows) { const r = stay(q); if (Number.isFinite(r.pull) && known.has(r.key) && !(child && BODY.has(r.key))) o[r.key] = [r.pull * Math.sqrt(W[r.part] ?? 1), r]; } return o; }, cost = (o) => Object.values(o).reduce((s, [v]) => s + Math.min(v * v, 40 * Math.abs(v)), 0);
  let now = first; const before = now; let x = L.map((l) => l.get(raw)); const x0 = x.slice(), span = L.map((l) => l.b - l.a), edge = (v, i) => Math.min(L[i].b, Math.max(L[i].a, v)), make = (x) => L.reduce((q, l, i) => x[i] === x0[i] ? q : l.set(q, x[i]), raw0);
  const val = (cmp, r) => { const q = cmp.rows.find((s) => s.key === r.key); return q && Number.isFinite(q.z) ? q : null; }, unit = (r, q) => own(r) ? Math.log(q.value / r.value) * 10 : r.stretch !== undefined && r.unit !== 'deg' ? Math.log(q.used / r.used) * 10 : r.stretch !== undefined ? (q.used - r.used) / 5 : (q.used - r.used) / r.sd;
  let mu = 1, tries = 0, J = null, last = null, old = 0; const idle = new Set(); for (let round = 0; round < rounds; round++) {
    const o = pull(now.cmp), rows = Object.values(o).map(([, r]) => r), y = rows.map((r) => r.pull), was = cost(o); if (!y.some((v) => Math.abs(v) > .05)) break;
    if (J && last && !old) { old = 1; const dy = rows.map((r) => unit(last.rows[r.key], r)), ds = x.map((v, i) => (v - last.x[i]) / span[i]), n2 = ds.reduce((q, v) => q + v * v, 0); rows.forEach((r, j) => { const e = (dy[j] - J[r.key].reduce((q, v, i) => q + v * ds[i], 0)) / n2; J[r.key] = J[r.key].map((v, i) => v + e * ds[i]); }); } // every second round the slopes are only corrected by what the last step did: half the time
    else { old = 0; J = Object.fromEntries(rows.map((r) => [r.key, new Array(L.length).fill(0)])); L.forEach((l, i) => { if (idle.has(i)) return; const d = span[i] * .04 * (x[i] + span[i] * .04 > l.b ? -1 : 1), t = x.slice(); t[i] += d; let c, any = 0; try { c = look(make(t), intent).cmp; } catch { return; } for (const r of rows) { const q = val(c, r); if (q) any = Math.max(any, Math.abs(J[r.key][i] = unit(r, q) / (d / span[i]))); } if (any < .05) idle.add(i); }); }
    last = { x: x.slice(), rows: Object.fromEntries(rows.map((r) => [r.key, r])) };
    // what is already inside its range holds its place, but softly; what is far off does not pull everything else along
    const w = rows.map((r) => Math.sqrt(W[r.part] ?? 1) * (Math.abs(r.pull) > 1e-9 || intent.keep?.[r.key] || intent.aim?.[r.key] ? 1 : .35) / Math.sqrt(1 + Math.abs(r.pull) / 4)); let best = null;
    for (let again = 0; again < 4 && !best; again++, mu *= 4) {
      let dx, free = L.map(() => true); for (let k = 0; k < 6; k++) { const id = L.map((_, i) => i).filter((i) => free[i]), dear = (i) => calm * (L[i].design ? 1.5 : 1), A = id.map((a) => id.map((b) => rows.reduce((s, r, j) => s + w[j] ** 2 * J[r.key][a] * J[r.key][b], a === b ? dear(a) * 2 + mu : 0))), g = id.map((a) => -rows.reduce((s, r, j) => s + w[j] ** 2 * J[r.key][a] * y[j], dear(a) * 2 * (x[a] - x0[a]) / span[a])), s = chol(A, g); dx = L.map(() => 0); id.forEach((i, j) => { dx[i] = s[j]; }); const hit = id.filter((i) => { const v = x[i] + dx[i] * span[i]; return (v > L[i].b && x[i] >= L[i].b - 1e-9) || (v < L[i].a && x[i] <= L[i].a + 1e-9); }); if (!hit.length) break; hit.forEach((i) => { free[i] = false; }); }
      for (const k of [1, .5]) { const t = x.map((v, i) => edge(v + Math.max(-.35, Math.min(.35, dx[i] * k)) * span[i], i)); let n; try { n = look(make(t), intent); } catch { continue; } const c = cost(pull(n.cmp)); if (c < was * .99 && (!best || c < best.c)) best = { c, t, n }; }
    }
    log(`round ${round + 1}: ${was.toFixed(1)} -> ${best ? best.c.toFixed(1) : 'no better'}`); if (!best) { if (!old) break; mu = 1; continue; } mu = Math.max(.05, mu / 12); x = best.t; now = best.n; if (best.c > was * .97 && ++tries > 1) break;
  }
  // landmarks jump a little, so slopes end early: the settings with the most say are then tried one at a time
  for (let sweep = 0, step = .06; sweep < 4 && J; sweep++, step *= sweep % 2 ? .4 : 1) { const o = pull(now.cmp); let c = cost(o) + 0, any = false; if (c < .3) break; const say = L.map((_, i) => Object.entries(o).reduce((q, [k, [v]]) => q + Math.abs((J[k]?.[i] || 0) * v), 0)), id = L.map((_, i) => i).filter((i) => say[i] > 0).sort((a, b) => say[b] - say[a]).slice(0, 9); for (const i of id) for (const d of [step, -step]) { const t = x.slice(); t[i] = edge(t[i] + d * span[i], i); if (t[i] === x[i]) continue; let n; try { n = look(make(t), intent); } catch { continue; } const q = cost(pull(n.cmp)); if (q < c * .98) { c = q; x = t; now = n; any = true; break; } } log(`one by one: ${c.toFixed(1)}`); if (!any && step < .03) break; }
  // round to what a slider can show, and take back what did next to nothing
  x = x.map((v, i) => { if (Math.abs(v - x0[i]) < .012 * span[i]) return x0[i]; const s = L[i].step || span[i] / 400, r = edge(Math.round(v / s) * s, i); return +r.toFixed(5); }); now = look(make(x), intent);
  const steps = L.map((l, i) => ({ id: l.id, part: l.part, design: !!l.design, from: x0[i], to: x[i], edge: x[i] !== x0[i] && (x[i] <= l.a + 1e-9 || x[i] >= l.b - 1e-9), share: Math.abs(x[i] - x0[i]) / span[i] })).filter((s) => s.from !== s.to).sort((a, b) => b.share - a.share), left = now.cmp.rows.filter((r) => r.state === 'out').map((r) => { const way = -Math.sign(r.pull), room = J?.[r.key] ? L.reduce((q, l, i) => q + Math.max(0, way * J[r.key][i] * (l.b - x[i]) / span[i], way * J[r.key][i] * (l.a - x[i]) / span[i]), 0) : 0; return { ...r, closed: room < Math.abs(r.pull) }; }); // closed: even all settings at their ends would not do
  return { raw: strip(make(x)), steps, before, after: now, left };
}
