import { handle, body, actorOf, intParam } from '@/lib/http';
import { one, q } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { parseAgeBand } from '@/lib/props';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

// PATCH /api/v1/explorers/4 { "age": 9, "birthday": "2017-03-02", "age_band": "8-10", "track": "solo-adventurer", "first_name": "Henley" }
// first_name changes what is printed on every future letter.
export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const id = intParam((await ctx.params).id);
  const cur = await one(`select * from explorers where id = $1`, [id]);
  if (!cur) throw new HttpError(404, 'Explorer not found');
  const b = await body(req);
  const v: Record<string, any> = {};
  if (b.first_name !== undefined) { if (!String(b.first_name).trim()) throw new HttpError(400, 'first_name cannot be empty'); v.first_name = String(b.first_name).trim(); }
  if (b.last_name !== undefined) v.last_name = b.last_name || null;
  if (b.age !== undefined) { const n = b.age === null || b.age === '' ? null : Number(b.age); if (n !== null && !(n > 0 && n < 19)) throw new HttpError(400, 'age must be a number of years'); v.age = n; }
  if (b.birthday !== undefined) { if (b.birthday && !/^\d{4}-\d{2}-\d{2}$/.test(b.birthday)) throw new HttpError(400, 'birthday must be YYYY-MM-DD'); v.birthday = b.birthday || null; }
  if (b.age_band !== undefined || b.track !== undefined) {
    const parsed = parseAgeBand(b.age_band);
    if (b.age_band !== undefined) v.age_band = b.age_band ? parsed.age_band ?? b.age_band : null;
    if (b.track !== undefined) { if (b.track && !['solo-adventurer', 'parent-partnered'].includes(b.track)) throw new HttpError(400, 'track must be solo-adventurer or parent-partnered'); v.track = b.track || null; }
    else if (parsed.track) v.track = parsed.track;
  }
  if (b.notes !== undefined) v.notes = b.notes ?? '';
  const cols = Object.keys(v);
  if (cols.length) {
    await q(`update explorers set ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')} where id = $1`, [id, ...cols.map((c) => v[c])]);
    await logActivity({ type: 'explorer.updated', message: `Explorer ${cur.first_name} updated (${cols.join(', ')})${v.first_name && v.first_name !== cur.first_name ? `: name is now ${v.first_name}` : ''}`, customer_id: cur.customer_id, actor: actorOf(req) });
  }
  return { explorer: await one(`select * from explorers where id = $1`, [id]) };
});
