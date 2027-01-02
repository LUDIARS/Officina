// The table: which row counts for a person of a sex and an age, and what to do where there is none.
import fs from 'node:fs';
export const NORMS = JSON.parse(fs.readFileSync(new URL('../../data/norms.json', import.meta.url), 'utf8')), STYLES = JSON.parse(fs.readFileSync(new URL('../../data/styles.json', import.meta.url), 'utf8'));
export const ITEM = Object.fromEntries(NORMS.items.map((i) => [i.key, i]));
/** Mean and standard deviation of a row. A row that only cites a range holds mean ± 2 sd. */
export const centre = (r) => r.range ? { mean: (r.range[0] + r.range[1]) / 2, sd: (r.range[1] - r.range[0]) / 4 } : { mean: r.mean, sd: r.sd };
const reads = (r, sex, age) => r.sex === sex && age >= r.age[0] && age <= r.age[1];
/** Gives { mean, sd, src, others: [rows of other sources], guess } or null. A child without a row of its own gets the grown mean times the share of
 *  growth reached at that age, marked as a guess. Nothing of the kind is done for the body. */
export function norm(key, { sex, age }) {
  const rows = NORMS.values.filter((r) => r.key === key && reads(r, sex, age)), main = rows.find((r) => !r.alt); if (main) return { ...centre(main), src: main.src, note: main.note, others: rows.filter((r) => r !== main).map((r) => ({ ...centre(r), src: r.src, note: r.note })) };
  const g = NORMS.growth, region = ITEM[key]?.region, i = g.ages.findIndex(([a, b]) => age >= a && age <= b); if (!region || i < 0) return null; const up = NORMS.values.find((r) => r.key === key && r.sex === sex && !r.alt && r.age[1] >= 30); if (!up) return null; const c = centre(up), k = g[sex][region][i] / 100; return { mean: c.mean * k, sd: c.sd * k, src: up.src, others: [], guess: `大人の平均 × ${g[sex][region][i]}%（${g.src}）` };
}
