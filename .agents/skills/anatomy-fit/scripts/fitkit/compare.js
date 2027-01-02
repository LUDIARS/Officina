// Measured values against the table, in the way the style asks for, with what the person wants to keep left alone.
import { ITEM, NORMS, STYLES, norm } from './norms.js';
export const LOOK = [['front', '正面：左右と目の高さがそろっている'], ['three', '斜め35度：遠い方の目が輪郭からはみ出さない、ほおが出すぎない'], ['side', '横：額、鼻、口、あごがなだらかにつながる'], ['below', '下から：鼻の穴、あごの裏、首のつながり'], ['gaze', '視線：両目が同じ物を見ている'], ['mood', '表情：力が抜けている。笑わせすぎ、固さ、にらみがない'], ['age', '年ごろ：決めた年齢に見える。大人びていない、幼すぎない'], ['self', 'この人らしさ：直す前の特徴が残っている'], ['whole', '髪と服を戻した姿：小さく表示しても崩れて見えない']];
export const BODY = new Set(['stature', 'cervH', 'crotchH', 'kneeH', 'armUp', 'armLow', 'handL', 'fingerL']);
export function style(id) { const s = STYLES[id]; if (!s || typeof s !== 'object') throw new Error(`no style ${id}: ${Object.keys(STYLES).filter((k) => k !== 'note').join(', ')}`); return s.same ? { ...STYLES[s.same], ja: s.ja } : s; }
/** What a person wrote down about the character. Throws on what can't be meant. */
export function readIntent(x) {
  const e = []; if (!x || typeof x !== 'object') throw new Error('the intent is no object'); const w = x.who || {}; if (!['m', 'f'].includes(w.sex)) e.push('who.sex: m or f (which table to lay beside it)'); if (!Number.isFinite(w.age) || w.age < 3 || w.age > 40) e.push('who.age: 3 to 40, other ages have no rows here'); try { style(x.style); } catch (q) { e.push(q.message); }
  for (const [k, v] of Object.entries(x.keep || {})) { if (!ITEM[k]) e.push(`keep.${k}: no such measure`); if (typeof v?.why !== 'string' || v.why.trim().length < 4) e.push(`keep.${k}: say why`); }
  for (const [k, v] of Object.entries(x.aim || {})) { if (!ITEM[k]) e.push(`aim.${k}: no such measure`); else if (ITEM[k].unit === 'deg') e.push(`aim.${k}: an angle has no multiple, use keep`); if (!(v?.to > .05 && v.to < 6)) e.push(`aim.${k}.to: how many times the mean, such as 1.3`); if (typeof v?.why !== 'string' || v.why.trim().length < 4) e.push(`aim.${k}: say why`); if (x.keep?.[k]) e.push(`${k}: keep or aim, not both`); }
  if (x.source && x.source !== 'model') e.push('source: only a model is measured here, never a person or a photograph'); if (e.length) throw new Error('intent:\n  ' + e.join('\n  ')); return { keep: {}, aim: {}, ...x };
}
/** m: { values, missing }, young: the figure is a child by its file. Gives rows sorted by how far they are out. */
export function compare(m, intent) {
  const st = style(intent.style), who = intent.who, child = who.age < 18, v = m.values, rows = [], real = st.judge === 'means', hb = norm('headB', who), size = !real && hb && v.headB ? hb.mean / v.headB : 1, tall = norm('stature', who), grow = tall && v.stature ? tall.mean / v.stature : 1;
  for (const it of NORMS.items) {
    const k = it.key; if (child && BODY.has(k) && k !== 'stature') continue; const n = norm(k, who); if (!(k in v) || !n) { if (k in v) rows.push({ key: k, ja: it.ja, part: it.part, unit: it.unit, value: v[k], state: 'nodata' }); else if (n) rows.push({ key: k, ja: it.ja, part: it.part, unit: it.unit, mean: n.mean, sd: n.sd, src: n.src, state: 'unmeasured' }); continue; }
    const body = BODY.has(k), scale = k === 'stature' || it.unit !== 'mm' ? 1 : body ? grow : size, x = v[k] * scale, z = (x - n.mean) / n.sd, r = { key: k, ja: it.ja, part: it.part, unit: it.unit, value: v[k], used: x, mean: n.mean, sd: n.sd, z, src: n.src, guess: n.guess, others: n.others }; let off = 0;
    if (real) { const a = st.aim, L = st.limit, lim = Math.sign(z) * Math.max(0, Math.abs(z) - a); r.state = Math.abs(z) <= L ? 'in' : n.others.some((o) => Math.abs(x - o.mean) <= L * o.sd) ? 'other' : 'out'; off = r.state === 'out' ? Math.abs(z) - L : 0; r.by = -lim * n.sd; r.pull = lim; }
    else { const b = st.stretch[k]; if (!b) { r.state = 'shown'; } else { const d = it.unit === 'deg', q = d ? x - n.mean : x / n.mean; r.stretch = q; r.allowed = b; const t = Math.min(b[1], Math.max(b[0], q)); r.pull = d ? (q - t) / 5 : Math.log(q / t) * 10; r.state = Math.abs(r.pull) <= .25 ? (Math.abs(z) <= 2 ? 'in' : 'style') : 'out'; /* 2.5% or about 1 degree: less can't be told by measuring again */ r.by = d ? t - q : (t - q) * n.mean; off = Math.abs(r.pull); } }
    if (r.by && !intent.aim?.[k]) r.by /= scale; r.off = off; const aim = intent.aim?.[k]; if (aim && it.unit !== 'deg') { r.aim = aim.to; r.why = aim.why; r.pull = Math.log(x / n.mean / aim.to) * (real ? n.mean / n.sd : 10); if (Math.abs(r.pull) < .1) r.pull = 0; r.by = aim.to * n.mean - x; if (scale !== 1) r.by /= scale; }
    const keep = intent.keep?.[k]; if (keep) { r.why = keep.why; if (r.state === 'out') r.state = 'kept'; r.pull = 0; } rows.push(r);
  }
  const order = { out: 0, kept: 1, other: 2, style: 3, in: 4, shown: 5, nodata: 6, unmeasured: 7 }; rows.sort((a, b) => order[a.state] - order[b.state] || (b.off || 0) - (a.off || 0)); return { rows, size, style: st.ja, judge: st.judge };
}
/** Numbers alone never pass a face. looked: { item: { ok, by, say } }. */
export function verdict(cmp, rel, looked = {}) { const out = cmp.rows.filter((r) => r.state === 'out').length, bad = rel.filter((r) => r.ok === false).length, open = LOOK.filter(([k]) => typeof looked[k]?.ok !== 'boolean' || !looked[k].by).map(([k]) => k), no = LOOK.filter(([k]) => looked[k]?.ok === false).map(([k]) => k); return { out, bad, open, no, pass: !out && !bad && !open.length && !no.length }; }
