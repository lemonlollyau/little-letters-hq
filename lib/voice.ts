import { randomBytes } from 'node:crypto';
import { one, q } from './db';
import { certificateInfo, type CertStory } from './certificates';
import { HttpError } from './plans';

// Pip's personalised voice message (the $5 add-on). HQ writes the script for the child, Indy (or
// an agent with Artlist) records it, and the MP3 uploaded to the plan is served from HQ at a
// private link, /pip/<token>, which is what the Christmas invitation's QR code points to.
//
// Artlist settings that match Pip's voice on the website: voice "Curiosity", model Eleven v3,
// English, British accent. Phone Call effect makes it sound like a voicemail (optional).

export const PIP_VOICE = {
  provider: 'Artlist',
  voice: 'Curiosity',
  model: 'Eleven v3',
  language: 'English',
  accent: 'British',
  effect: 'Phone Call (optional: makes it sound like a voicemail)',
  target_seconds: 90,
};

export function baseUrl() {
  const fromEnv = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, '');
  if (fromEnv) return fromEnv;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:3000';
}

// About 90 seconds read at Pip's pace. The letters' rules apply: "you", never he or she; no
// spoilers (Lantern Point never says who the letter is for).
export function voiceScript(story: CertStory, firstName: string, festive: boolean) {
  const name = firstName || 'Explorer';
  const xmas = festive ? ' And a very merry Christmas to you!' : '';
  if (story === 'lantern-point') {
    return [
      `Hello, hello! Is that ${name}? Oh, how wonderful! It's me, Pip the Postbunny, calling from the post office at Lantern Point.${xmas} I've delivered thousands and thousands of letters in my time, and every single one has arrived. Well, every one except one.`,
      `You see, yesterday I was sweeping the post room when my broom hit a loose floorboard. Underneath was a dusty old mailbag, so dusty that I sneezed nine times. And inside was one letter. It was posted in nineteen twenty-six, and it has never, ever been delivered! There's no address on the front, just a riddle. And on the back, someone has written: do not open until my trail is followed.`,
      `Now, a Postbunny never opens a letter that isn't addressed to them. It's the most important rule of the post. So I need to work out who it's for, and for that I need a clever, careful, curious helper. When I asked the Great Ledger who could help me, it showed me your name, ${name}.`,
      `So keep a close eye on your letterbox. Very soon my first letter will arrive, with a secret code to crack. Together, we'll follow the trail all the way to the end.`,
      `Ears up and paws crossed! This is Pip, signing off. Paws and stamps!`,
    ].join('\n\n');
  }
  return [
    `Hello, hello! Is that ${name}? Oh, how wonderful! It's me, Pip the Postbunny, calling all the way from Lantern Point.${xmas} I look after the post for a very secret club called the Lost Explorer Society, and I simply had to call you, because something extraordinary has happened.`,
    `Last night, the Society's Great Ledger started to glow. That's our magic book. It only ever writes down the names of children who are curious, brave and very good at noticing things. And there, in shimmering ink that nobody poured, a brand-new name appeared. Your name, ${name}!`,
    `That means you've been chosen, and I really do need your help. Our Keeper, Professor Theodore Finch, has gone missing. He's left behind a trail of clues, secret codes and pieces of a very old map, and I can't follow it on my own. I've tried. I got completely muddled and had to have a little lie-down.`,
    `So here's the plan. Very soon, a real letter will arrive in your letterbox, with your name on the front and my wax seal on the back. Inside, you'll find the very first clue. Keep your eyes sharp, your pencil ready and your thinking cap firmly on.`,
    `I'll be waiting by the post, ears up and paws crossed. Bye for now, ${name}! This is Pip, signing off. Paws and stamps!`,
  ].join('\n\n');
}

export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
// Pip's recorded pace on Eleven v3 is about 2.6 words a second.
export const estSeconds = (s: string) => Math.round(wordCount(s) / 2.6);

export async function voiceInfo(planId: number, over: { story?: string | null; name?: string | null; festive?: boolean | null } = {}) {
  const p = await one(`select p.*, o.ordered_at from plans p left join orders o on o.id = p.order_id where p.id = $1`, [planId]);
  if (!p) throw new HttpError(404, `Plan ${planId} not found`);
  const cert = await certificateInfo(planId, { story: over.story ?? null, name: over.name ?? null });
  const xmasOnOrder = p.order_id ? !!(await one(`select 1 as y from plans where order_id = $1 and product_key = 'christmas-package' limit 1`, [p.order_id])) : false;
  const festive = over.festive ?? (p.product_key === 'christmas-package' || xmasOnOrder);
  const script = voiceScript(cert.story, cert.first_name, festive);
  const file = await one(`select id, file_name, size_bytes, created_at from plan_files where plan_id = $1 and kind = 'voice' order by id desc limit 1`, [planId]);
  return {
    plan_id: planId,
    first_name: cert.first_name,
    story: cert.story,
    festive,
    script,
    words: wordCount(script),
    est_seconds: estSeconds(script),
    voice: PIP_VOICE,
    file: file ? { ...file, url: `/api/v1/plans/${planId}/files/${file.id}` } : null,
    public_url: p.voice_token && file ? `${baseUrl()}/pip/${p.voice_token}` : null,
    voice_url: p.voice_url ?? null,
    missing: cert.first_name ? [] : ["child's name"],
  };
}

// After a voice file is uploaded: give the plan a private link and use it as the plan's voice_url
// (unless Indy set a link of her own). A voice add-on attached to a Christmas Pack prints that
// link as the QR code on the invitation.
export async function linkVoiceFile(planId: number) {
  const p = await one(`select id, voice_token, voice_url, order_id, product_key from plans where id = $1`, [planId]);
  if (!p) return null;
  let token = p.voice_token as string | null;
  if (!token) {
    token = randomBytes(12).toString('base64url');
    await q(`update plans set voice_token = $2 where id = $1`, [planId, token]);
  }
  const url = `${baseUrl()}/pip/${token}`;
  const ours = (u: string | null) => !u || u.startsWith(`${baseUrl()}/pip/`);
  if (ours(p.voice_url)) await q(`update plans set voice_url = $2, voice_message = true, updated_at = now() where id = $1`, [planId, url]);
  // A stand-alone voice to-do on an order that also has a Christmas Pack: point the pack's QR here.
  if (p.product_key === 'voice-message' && p.order_id) {
    const packs = await q(`select id, voice_url from plans where order_id = $1 and product_key = 'christmas-package'`, [p.order_id]);
    for (const x of packs) if (ours(x.voice_url)) await q(`update plans set voice_url = $2, voice_message = true, updated_at = now() where id = $1`, [x.id, url]);
  }
  return url;
}

export async function voiceByToken(token: string) {
  if (!/^[\w-]{8,64}$/.test(token)) return null;
  const p = await one(`select p.id, e.first_name from plans p left join explorers e on e.id = p.explorer_id where p.voice_token = $1`, [token]);
  if (!p) return null;
  const f = await one(`select id, content_type, size_bytes from plan_files where plan_id = $1 and kind = 'voice' order by id desc limit 1`, [p.id]);
  return f ? { plan_id: p.id as number, first_name: (p.first_name as string | null) ?? null, file_id: f.id as number, content_type: f.content_type as string } : null;
}
