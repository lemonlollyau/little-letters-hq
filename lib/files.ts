import { one, q } from './db';
import { logActivity } from './activity';
import { HttpError } from './plans';
import { linkVoiceFile } from './voice';

// Files on a plan (P1.3): certificate PDFs and voice-message audio. Stored in Postgres as
// base64 so no extra storage service is needed. Vercel limits an upload to about 4.5 MB.

export const MAX_BYTES = 4 * 1024 * 1024;
const OK_TYPES = /^(application\/pdf|image\/(png|jpeg)|audio\/(mpeg|mp3|mp4|x-m4a|m4a|wav|x-wav|aac|ogg))$/;

export async function addPlanFile(planId: number, file: File, kind: string | null, actor: string) {
  const plan = await one(`select * from plans where id = $1`, [planId]);
  if (!plan) throw new HttpError(404, `Plan ${planId} not found`);
  if (file.size > MAX_BYTES) throw new HttpError(413, `File is ${(file.size / 1048576).toFixed(1)} MB; the limit is 4 MB. Export a smaller PDF or MP3.`);
  const type = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : file.name.toLowerCase().endsWith('.mp3') ? 'audio/mpeg' : '');
  if (!OK_TYPES.test(type)) throw new HttpError(415, `Unsupported file type ${type || '(unknown)'}: use PDF, PNG, JPG, MP3, M4A or WAV.`);
  const k = kind || (type.startsWith('audio/') ? 'voice' : 'certificate');
  if (!['certificate', 'voice', 'other'].includes(k)) throw new HttpError(400, 'kind must be certificate, voice or other');
  const data = Buffer.from(await file.arrayBuffer()).toString('base64');
  const row = (await one(
    `insert into plan_files (plan_id, kind, file_name, content_type, size_bytes, data_b64, actor) values ($1,$2,$3,$4,$5,$6,$7) returning id, plan_id, kind, file_name, content_type, size_bytes, created_at`,
    [planId, k, file.name.replace(/[^\p{L}\p{N} ._()-]+/gu, '-').slice(0, 150), type, file.size, data, actor],
  ))!;
  if (plan.series_key === 'digital' && plan.status === 'to_do') await q(`update plans set status = 'file_ready', updated_at = now() where id = $1`, [planId]);
  // A voice recording gets a private link (/pip/<token>) that the invitation QR and emails use.
  if (k === 'voice') await linkVoiceFile(planId);
  await logActivity({ type: 'file.added', message: `${k === 'voice' ? 'Voice file' : 'File'} ${row.file_name} added to plan #${planId}`, customer_id: plan.customer_id, plan_id: planId, actor });
  const fresh = await one(`select status from plans where id = $1`, [planId]);
  return { ...row, url: `/api/v1/plans/${planId}/files/${row.id}`, status: fresh?.status };
}

export async function listPlanFiles(planId: number) {
  const rows = await q(`select id, plan_id, kind, file_name, content_type, size_bytes, actor, created_at from plan_files where plan_id = $1 order by id desc`, [planId]);
  return rows.map((r) => ({ ...r, url: `/api/v1/plans/${planId}/files/${r.id}` }));
}

export async function getPlanFile(planId: number, fileId: number) {
  const r = await one(`select * from plan_files where plan_id = $1 and id = $2`, [planId, fileId]);
  if (!r) throw new HttpError(404, 'File not found');
  return r;
}

export async function deletePlanFile(planId: number, fileId: number, actor: string) {
  const r = await one(`delete from plan_files where plan_id = $1 and id = $2 returning file_name`, [planId, fileId]);
  if (!r) throw new HttpError(404, 'File not found');
  const left = await one(`select count(*)::int n from plan_files where plan_id = $1`, [planId]);
  if (!left?.n) await q(`update plans set status = 'to_do' where id = $1 and status = 'file_ready'`, [planId]);
  const plan = await one(`select customer_id from plans where id = $1`, [planId]);
  await logActivity({ type: 'file.removed', message: `File ${r.file_name} removed from plan #${planId}`, customer_id: plan?.customer_id, plan_id: planId, actor });
}
