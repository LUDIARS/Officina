// Measures between landmarks, each as its item in data/norms.json defines it. Lengths in mm, angles in degrees, ratios in per cent.
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), deg = (r) => r * 180 / Math.PI;
const angle = (a, b, c) => { const u = a.map((v, i) => v - b[i]), w = c.map((v, i) => v - b[i]); return deg(Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (Math.hypot(...u) * Math.hypot(...w)))))); };
const ratio = (a, b) => a / b * 100;
/** name: [marks it needs, how]. The marks of the character's left side; a distance across the face is taken to the other side, `name_r`, or to the mirrored place. */
const across = (k) => [[k], (M) => M[k + '_r'] ? len(M[k], M[k + '_r']) : 2 * Math.abs(M[k][0])], two = (a, b) => [[a, b], (M) => len(M[a], M[b])], turn = (a, b, c) => [[a, b, c], (M) => angle(M[a], M[b], M[c])];
const HOW = {
  headL: [['g', 'op'], (M) => M.g[2] - M.op[2]], headB: across('eu'), faceW: across('zy'), jawW: across('go'), ngn: two('n', 'gn'), enen: across('en'), exex: across('ex'), pfl: two('en', 'ex'), ipd: across('pu'),
  pfh: [['ps', 'pi'], (M) => M.ps[1] - M.pi[1]], mrd1: [['ps', 'pu'], (M) => M.ps[1] - M.pu[1]], tilt: [['en', 'ex'], (M) => deg(Math.atan2(M.ex[1] - M.en[1], Math.abs(M.ex[0] - M.en[0])))],
  nsn: two('n', 'sn'), nprn: two('n', 'prn'), snprn: two('sn', 'prn'), alal: across('al'), nol: two('na', 'nb'), nos: two('nc', 'nd'), noa: [['na', 'nb'], (M) => { const d = [Math.abs(M.nb[0]) - Math.abs(M.na[0]), M.na[2] - M.nb[2]]; return 2 * deg(Math.atan2(Math.abs(d[0]), Math.abs(d[1]))); }], col: [['nc'], (M) => 2 * Math.abs(M.nc[0])],
  chch: across('ch'), snsto: two('sn', 'sto'), stosl: two('sto', 'sm'), vermU: two('ls', 'sto'), vermL: two('sto', 'li'),
  nf: turn('g', 'n', 'prn'), nfb: [['g', 'n', 'mid'], (M) => angle(M.g, M.n, M.mid)], vn: [['n', 'prn'], (M) => deg(Math.atan2(M.prn[2] - M.n[2], M.n[1] - M.prn[1]))], nl: turn('cm', 'sn', 'ls'), lm: turn('li', 'sm', 'pg'), fc: turn('g', 'sn', 'pg'), tfc: turn('g', 'prn', 'pg'),
  earL: two('sa', 'sba'), earW: [['pra', 'pa', 'sa', 'sba'], (M) => { const a = [M.sa[1] - M.sba[1], M.sa[2] - M.sba[2]], l = Math.hypot(...a), d = [M.pra[1] - M.pa[1], M.pra[2] - M.pa[2]]; return Math.abs(-a[1] * d[0] + a[0] * d[1]) / l; }],
  earA: [['sa', 'sba', 'n', 'prn'], (M) => Math.abs(deg(Math.atan2(M.prn[2] - M.n[2], M.n[1] - M.prn[1])) - deg(Math.atan2(M.sba[2] - M.sa[2], M.sa[1] - M.sba[1])))],
  r_nasal: [['al', 'n', 'sn'], (M, v) => ratio(v.alal, v.nsn)], r_nosemouth: [['al', 'ch'], (M, v) => ratio(v.alal, v.chch)], r_eyenose: [['en', 'al'], (M, v) => ratio(v.enen, v.alal)], r_noseface: [['n', 'sn', 'gn'], (M, v) => ratio(v.nsn, v.ngn)], r_lowerface: [['sn', 'n', 'gn'], (M, v) => ratio(len(M.sn, M.gn), v.ngn)], r_chinface: [['sto', 'n', 'gn'], (M, v) => ratio(len(M.sto, M.gn), v.ngn)], r_lipnose: [['sn', 'sto', 'n'], (M, v) => ratio(v.snsto, v.nsn)], r_upperbiocular: [['n', 'sto', 'ex'], (M, v) => ratio(len(M.n, M.sto), v.exex)],
};
/** marks: { name: [x, y, z] in mm }. more: values that are no distance between marks (iris, ball, body lengths). Gives { values, missing: { key: [marks] } }. */
export function measure(marks, more = {}) { const M = { ...marks }, values = {}, missing = {}; if (M.n && M.prn && !M.mid) M.mid = M.bridge || null; for (const [k, [need, how]] of Object.entries(HOW)) { const no = need.filter((q) => !M[q]); if (no.length) missing[k] = no; else values[k] = how(M, values); } for (const k in more) if (Number.isFinite(more[k])) values[k] = more[k]; for (const k in values) if (!Number.isFinite(values[k])) { missing[k] = ['?']; delete values[k]; } return { values, missing }; }
export const KEYS = Object.keys(HOW);
