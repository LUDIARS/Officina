// Landmarks. Those in the middle line are found on the surface itself; eyes, mouth and ears come from the drawing of a formula character, from a file
// of marks, or stay unknown. What is unknown is not measured, never guessed. Names follow anthropometry: n root of the nose, prn its tip, sn below it ...
export const MIDDLE = ['v', 'op', 'g', 'n', 'prn', 'sn', 'ls', 'sto', 'li', 'sm', 'pg', 'gn'], SIDE = ['eu', 'zy', 'go', 'al', 'ch', 'en', 'ex', 'ps', 'pi', 'pu', 'sa', 'sba', 'pra', 'pa', 'na', 'nb', 'nc', 'nd', 'brow'];
// na nb: ends of the long axis of a nostril, nc nd: of the short one, pra pa: front and back of the ear
const most = (a, f) => { let b = null, m = -Infinity; for (const q of a) { const v = f(q); if (v > m) { m = v; b = q; } } return b; };
/** Height of the line through p and q (both [y, z]) at y. */
const on = (p, q, y) => p[1] + (q[1] - p[1]) * (y - p[0]) / ((q[0] - p[0]) || 1e-9);

/** eye: height of the pupils in mm. chin: rough height of the chin, mouth: height of the mouth line when it is drawn. Returns { name: [x, y, z] }, missing ones left out, and `unsure`: names found by a rule of thumb. */
export function middle(skin, { eye, chin, mouth } = {}) {
  const P = skin.profile(), out = {}, unsure = [], put = (k, q) => { if (q) out[k] = [0, q[0], q[1]]; }, top = skin.hi[1]; if (P.length < 40) throw new Error('no middle line: is the face turned to +Z and its middle at x = 0?');
  if (!Number.isFinite(eye)) throw new Error('the height of the eyes is needed (mark pu)'); const S = (top - eye) / 115, cut = (a, b) => P.filter(([y]) => y <= Math.max(a, b) && y >= Math.min(a, b)); // S: size of this head against a grown one, where the crown lies about 115 mm above the eyes
  const prn = most(cut(eye - 6 * S, eye - 75 * S), ([y, z]) => z - .15 * Math.abs(y - eye + 35 * S) / S); put('prn', prn); if (!prn) return { marks: out, unsure };
  const high = cut(eye + 30 * S, eye + 31 * S)[0], n = most(cut(eye + 22 * S, prn[0] + 8 * S), ([y, z]) => on(prn, high, y) - z); put('n', n);
  const over = cut(n[0] + 45 * S, n[0] + 46 * S)[0], g = over && most(cut(n[0] + 5 * S, n[0] + 25 * S), ([y, z]) => z - on(n, over, y)); if (g && g[1] - on(n, over, g[0]) > .2) put('g', g); else { put('g', cut(n[0] + 12 * S, n[0] + 12.5 * S)[0]); unsure.push('g'); }
  // the chin ends where the surface falls back under it
  let end = P.length - 1; for (let i = P.indexOf(prn); i < P.length - 30; i++) if (P[i][0] < (chin ?? eye - 70 * S) + 12 * S && P[i][1] - P[i + 24][1] > 9 * S) { end = i + 24; break; } const face = P.slice(P.indexOf(prn), end + 1), gn = most(face.filter(([y]) => y < prn[0] - 30 * S), ([y, z]) => z - y); put('gn', gn); if (!gn) return { marks: out, unsure };
  const pg = most(face.filter(([y]) => y > gn[0] + 2 * S && y < gn[0] + 22 * S), ([, z]) => z); put('pg', pg);
  const lipTop = most(face.filter(([y]) => y < prn[0] - 12 * S && y > prn[0] - 38 * S), ([, z]) => z), sn = most(face.filter(([y]) => y < prn[0] - 2 * S && y > lipTop[0]), ([y, z]) => on(prn, lipTop, y) - z); put('sn', sn); if (!sn || !pg) return { marks: out, unsure };
  const d = face.filter(([y]) => y < sn[0] - 2 * S && y > pg[0] + 1).map(([y, z]) => [y, z, z - on(sn, pg, y)]), peaks = [], dips = []; const w = Math.round(3 * S / .25); d.forEach((q, i) => { const a = d.slice(Math.max(0, i - w), i), b = d.slice(i + 1, i + 1 + w); if (a.length < w / 2 || b.length < w / 2) return; if (a.every((r) => r[2] <= q[2]) && b.every((r) => r[2] < q[2])) peaks.push(q); if (a.every((r) => r[2] >= q[2]) && b.every((r) => r[2] > q[2])) dips.push(q); });
  const sto = Number.isFinite(mouth) ? most(d, ([y]) => -Math.abs(y - mouth)) : dips.find((q) => peaks.some((p) => p[0] > q[0]) && peaks.some((p) => p[0] < q[0])); if (!sto) return { marks: out, unsure }; put('sto', sto);
  const near = (a) => a.filter((p) => Math.abs(p[0] - sto[0]) < 16 * S), ls = near(peaks).filter((p) => p[0] > sto[0]).at(-1), li = near(peaks).find((p) => p[0] < sto[0]); put('ls', ls); put('li', li);
  const sm = most(d.filter(([y]) => y < (li ? li[0] : sto[0] - 5 * S) - 1 && y > pg[0] + 2 * S), (q) => -(q[1] - on(li || sto, pg, q[0]))); put('sm', sm); return { marks: out, unsure };
}

/** Crown, back and widths of the bare head. ear: z of the front edge of the ear. */
export function around(skin, { eye, M, ear = -Infinity }) {
  const out = {}, S = (skin.hi[1] - eye) / 115; let v = null, op = null, eu = null; skin.each((x, y, z) => { if (!v || y > v[1]) v = [x, y, z]; if (y > eye - 20 * S && Math.abs(x) < 15 * S && (!op || z < op[2])) op = [0, y, z]; if (y > eye + 18 * S && (!eu || Math.abs(x) > eu[0])) eu = [Math.abs(x), y, z]; }); out.v = [0, v[1], v[2]]; out.op = op; out.eu = eu;
  if (M.n && M.sn) { let zy = null; skin.each((x, y, z) => { if (y < M.n[1] - 4 && y > M.sn[1] + 2 && z > ear && (!zy || Math.abs(x) > zy[0])) zy = [Math.abs(x), y, z]; }); if (zy) out.zy = zy; } if (M.sto) { const q = skin.wide(M.sto[1], { front: ear - 25 * S }); if (q) out.go = q; } return out;
}
/** Outer end of a wing of the nose: where a level cut through it turns from the nose into the cheek, the sharpest hollow. */
export function wing(skin, prn, sn, S = 1, side = 1) {
  // the crease is the place of the strongest hollow; the mean around it, weighted by how hollow, so that it doesn't jump from edge to edge of a coarse net
  let best = null; for (let y = sn[1]; y <= prn[1] + 4 * S; y += .5) { const row = [], h = 2 * S; let top = 0; for (let x = 4 * S; x < 26 * S; x += .5) { const a = skin.front(side * (x - h), y), b = skin.front(side * x, y), c = skin.front(side * (x + h), y); if (a === null || b === null || c === null) continue; const k = (a - 2 * b + c) / (h * h); if (k > 0) row.push([x, k]); if (k > top) top = k; } if (top <= .03) continue; const peak = row.find((q) => q[1] === top)[0], near = row.filter(([x]) => Math.abs(x - peak) <= 5 * S), sum = near.reduce((q, [, k]) => q + k * k, 0), x = near.reduce((q, [x, k]) => q + x * k * k, 0) / sum; if (!best || x > best[0]) best = [x, y, skin.front(side * x, y)]; }
  return best && [side * best[0], best[1], best[2]];
}
export const NAMES = {"v": "頭のてっぺん", "op": "後頭部の一番後ろ", "g": "眉間", "n": "鼻根", "prn": "鼻先", "sn": "鼻の下", "ls": "上くちびるの縁", "sto": "口の合わせ目", "li": "下くちびるの縁", "sm": "下くちびるの下のくぼみ", "pg": "あごの一番前", "gn": "あご先の下", "eu": "頭の一番広い所", "zy": "ほお骨の一番外", "go": "下あごの角", "al": "小鼻の一番外", "ch": "口の端", "en": "目頭", "ex": "目尻", "ps": "瞳の上の上まぶた", "pi": "瞳の下の下まぶた", "pu": "瞳の中心", "sa": "耳の上端", "sba": "耳の下端", "pra": "耳の前", "pa": "耳の後ろ", "na": "鼻の穴の奥の端", "nb": "鼻の穴の外の端", "nc": "鼻の穴の内側", "nd": "鼻の穴の外側", "brow": "眉の真ん中"};
