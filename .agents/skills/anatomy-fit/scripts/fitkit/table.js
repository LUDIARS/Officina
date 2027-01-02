// The results as text a person reads: a table, the changes, the looking list.
import { LOOK } from './compare.js';
const n1 = (v) => Number.isFinite(v) ? (Math.abs(v) < 100 ? v.toFixed(1) : v.toFixed(0)) : '—', unit = (r) => ({ deg: '度', mm: ' mm' })[r.unit] || '%', sign = (v) => (Math.abs(v) < .05 ? '±' : v > 0 ? '+' : '−') + n1(Math.abs(v));
export const STATE = { out: '外れ', kept: '残す', other: '別の出典では内', style: '画風の内', in: '内', shown: '参考', nodata: '資料なし', unmeasured: '測れない' };
const off = (r) => r.stretch === undefined ? (Number.isFinite(r.z) ? `${sign(r.z)} SD` : '') : r.unit === 'deg' ? `${sign(r.stretch)}度` : `${(r.stretch * 100).toFixed(0)}%`, span = (r, judge) => r.allowed ? r.unit === 'deg' ? `${sign(r.allowed[0])}〜${sign(r.allowed[1])}度` : `${Math.round(r.allowed[0] * 100)}〜${Math.round(r.allowed[1] * 100)}%` : judge === 'means' && r.mean ? '±2 SD' : '';
export const rowsOf = (cmp) => cmp.rows.filter((r) => r.state !== 'nodata' && r.state !== 'unmeasured').map((r) => [r.ja, `${n1(r.value)}${unit(r)}`, `${n1(r.mean)} ± ${n1(r.sd)}${unit(r)}${r.guess ? '（推定）' : ''}`, off(r), span(r, cmp.judge), STATE[r.state] + (r.why ? `：${r.why}` : ''), r.state === 'out' && r.by ? `${sign(r.by)}${unit(r)}` : '']);
const md = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
export const table = (cmp) => md(['項目', '今', '平均 ± ばらつき', '平均と比べて', 'この画風の幅', '判定', '直す量'], rowsOf(cmp));
/** Before and after of the same measures, what changed most first. */
export function pairs(a, b) { const B = Object.fromEntries(b.rows.map((r) => [r.key, r])), rank = (r) => [B[r.key]?.state === 'out' ? 0 : r.state === 'out' ? 1 : 2, -(r.off || 0)]; return a.rows.filter((r) => Number.isFinite(r.z) && Number.isFinite(B[r.key]?.z)).sort((p, q) => rank(p)[0] - rank(q)[0] || rank(p)[1] - rank(q)[1]).map((r) => { const q = B[r.key]; return [r.ja, `${n1(r.value)}${unit(r)}`, `${n1(q.value)}${unit(q)}`, `${n1(r.mean)}${unit(r)}`, off(r), off(q), span(q, b.judge), `${STATE[r.state]} → ${STATE[q.state]}`]; }); }
export const pairTable = (a, b) => md(['項目', '前', '後', '平均', '前：平均比', '後：平均比', 'この画風の幅', '判定'], pairs(a, b));
const num = (v) => +(+v).toFixed(4);
export const stepTable = (steps) => md(['設定', '前', '後', ''], steps.map((s) => [`\`${s.id}\``, num(s.from), num(s.to), s.edge ? 'つまみの端' : s.design ? '設計の数字' : '']));
export const relTable = (rel) => md(['関係', '判定', '中身'], rel.map((r) => [r.ja, r.ok === null ? '目で見る' : r.ok ? 'よい' : '崩れ', r.say]));
export const lookTable = (looked = {}) => md(['見る所', '判定', '見た人', 'ひとこと'], LOOK.map(([k, ja]) => { const q = looked[k]; return [ja, q?.ok === true ? 'よい' : q?.ok === false ? 'だめ' : 'まだ', q?.by || '', q?.say || '']; }));
/** What no setting can bring into the range. */
export const leftText = (left) => left.length ? left.map((r) => `- ${r.ja}：今 ${n1(r.value)}${unit(r)}、あと ${sign(r.by)}${unit(r)}。${r.closed ? '設定を全部端まで動かしても届かない。形の計算を直すか、理由を書いて残す' : 'ほかの項目との引っぱり合いで止まった。どちらを優先するかを決める'}`).join('\n') : '- なし';
