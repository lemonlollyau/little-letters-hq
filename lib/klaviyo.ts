// Sends events to the Little Letters Club Klaviyo account. Klaviyo flows triggered by these
// metrics send the actual emails (see docs/klaviyo-setup.md):
//   "Pack Posted"               -> "Charlie's Chapter 3 is on its way" to the purchaser
//   "Explorer Details Received" -> optional welcome / thank-you flow
// With no KLAVIYO_PRIVATE_KEY set, nothing is sent and the result says so.

export type KlaviyoResult = { ok: boolean; status: string };

export async function sendKlaviyoEvent(
  metric: string,
  email: string,
  profile: { first_name?: string | null; last_name?: string | null },
  properties: Record<string, unknown>,
  uniqueId: string,
  time?: Date,
): Promise<KlaviyoResult> {
  const key = process.env.KLAVIYO_PRIVATE_KEY;
  if (!key) return { ok: false, status: 'skipped: KLAVIYO_PRIVATE_KEY not set' };
  if (!email) return { ok: false, status: 'skipped: no purchaser email' };
  const body = {
    data: {
      type: 'event',
      attributes: {
        properties,
        unique_id: uniqueId,
        time: (time ?? new Date()).toISOString(),
        metric: { data: { type: 'metric', attributes: { name: metric } } },
        profile: {
          data: {
            type: 'profile',
            attributes: {
              email,
              ...(profile.first_name ? { first_name: profile.first_name } : {}),
              ...(profile.last_name ? { last_name: profile.last_name } : {}),
            },
          },
        },
      },
    },
  };
  try {
    const res = await fetch('https://a.klaviyo.com/api/events', {
      method: 'POST',
      headers: {
        Authorization: `Klaviyo-API-Key ${key}`,
        revision: process.env.KLAVIYO_REVISION || '2025-07-15',
        'content-type': 'application/vnd.api+json',
        accept: 'application/vnd.api+json',
      },
      body: JSON.stringify(body),
    });
    if (res.status === 202 || res.ok) return { ok: true, status: `sent (${metric})` };
    const text = (await res.text()).slice(0, 300);
    return { ok: false, status: `Klaviyo error ${res.status}: ${text}` };
  } catch (e: any) {
    return { ok: false, status: `Klaviyo unreachable: ${e?.message ?? e}` };
  }
}
