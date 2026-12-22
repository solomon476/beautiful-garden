import type { IncomingMessage, ServerResponse } from 'node:http';
import type { PushSubscription } from 'web-push';
import { createClient } from '@supabase/supabase-js';

interface PushRequestBody {
  recipientId?: string;
  senderId?: string;
  title?: string;
  message?: string;
  targetTab?: string;
  tag?: string;
}

const PUSH_QUESTION_ID = '__garden_push_sub__';

function sendJson(res: ServerResponse, statusCode: number, body: Record<string, unknown>) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<PushRequestBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as PushRequestBody;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as PushRequestBody;
    } catch {
      return {};
    }
  }

  return await new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? (JSON.parse(raw) as PushRequestBody) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function getPushConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:perfecttime@garden.app').trim();
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  return { publicKey, privateKey, subject, supabaseUrl, supabaseKey };
}

export interface PushHandlerDeps {
  sendNotification?: (
    sub: PushSubscription,
    payload: string,
    options?: Record<string, unknown>
  ) => Promise<unknown>;
  setVapidDetails?: (subject: string, publicKey: string, privateKey: string) => void;
  supabaseClient?: ReturnType<typeof createClient>;
  configOverride?: ReturnType<typeof getPushConfig>;
}

export async function handlePushRequest(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
  deps: PushHandlerDeps = {}
) {
  const config = deps.configOverride || getPushConfig();
  const hasVapid = Boolean(config.publicKey && config.privateKey);
  const hasSupabase = Boolean(config.supabaseUrl && config.supabaseKey);

  if (req.method === 'GET') {
    sendJson(res, 200, {
      configured: hasVapid && hasSupabase,
      publicKey: hasVapid ? config.publicKey : null,
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  if (!hasVapid || !hasSupabase) {
    sendJson(res, 200, {
      ok: false,
      configured: false,
      sent: 0,
      reason: 'Server Web Push keys or Supabase environment variables are not configured yet.',
    });
    return;
  }

  const payload = await readJsonBody(req);
  const recipientId = String(payload.recipientId || '').trim();
  const title = String(payload.title || 'Perfect Time 🌷').trim().slice(0, 120);
  const message = String(payload.message || 'A sweet whisper in our private garden ♡')
    .trim()
    .slice(0, 220);
  const targetTab = String(payload.targetTab || 'garden').trim();
  const tag = String(payload.tag || `perfect-time-${Date.now()}`).trim();

  if (!recipientId) {
    sendJson(res, 400, { ok: false, error: 'Missing recipientId' });
    return;
  }

  let setVapid = deps.setVapidDetails;
  let sendPush = deps.sendNotification;
  if (!setVapid || !sendPush) {
    const wpMod = (await import('web-push')) as typeof import('web-push') & {
      default?: typeof import('web-push');
    };
    const wp = wpMod.default ?? wpMod;
    setVapid = setVapid || ((s, pub, priv) => wp.setVapidDetails(s, pub, priv));
    sendPush = sendPush || ((sub, body, opts) => wp.sendNotification(sub, body, opts));
  }

  try {
    setVapid(config.subject, config.publicKey, config.privateKey);
  } catch (err) {
    console.warn('Invalid VAPID configuration:', err);
    sendJson(res, 500, { ok: false, error: 'Invalid VAPID configuration' });
    return;
  }

  const supabase = deps.supabaseClient || createClient(config.supabaseUrl, config.supabaseKey);
  const { data: rows, error } = await supabase
    .from('question_responses')
    .select('id, response')
    .eq('question_id', PUSH_QUESTION_ID)
    .eq('user_id', recipientId);

  if (error) {
    console.warn('Failed to fetch push subscriptions:', error);
    sendJson(res, 500, { ok: false, error: 'Failed to load recipient subscriptions' });
    return;
  }

  const seenEndpoints = new Set<string>();
  const targets: { rowId: string; sub: PushSubscription }[] = [];

  for (const row of (rows || []) as Array<{ id: string; response: string }>) {
    try {
      const parsed = JSON.parse(row.response || '{}') as Partial<PushSubscription>;
      if (!parsed.endpoint || !parsed.keys?.p256dh || !parsed.keys?.auth) continue;
      if (seenEndpoints.has(parsed.endpoint)) continue;
      seenEndpoints.add(parsed.endpoint);
      targets.push({
        rowId: row.id,
        sub: {
          endpoint: parsed.endpoint,
          keys: {
            p256dh: parsed.keys.p256dh,
            auth: parsed.keys.auth,
          },
        },
      });
    } catch {
      // Ignore malformed stored push subscription rows
    }
  }

  if (targets.length === 0) {
    sendJson(res, 200, { ok: true, configured: true, sent: 0, subscriptions: 0 });
    return;
  }

  const pushPayload = JSON.stringify({
    title,
    body: message,
    url: `/?tab=${encodeURIComponent(targetTab)}`,
    targetTab,
    tag,
  });

  let sentCount = 0;
  const staleRowIds: string[] = [];

  await Promise.all(
    targets.map(async ({ rowId, sub }) => {
      try {
        await sendPush(sub, pushPayload, { TTL: 60 * 60 * 24 });
        sentCount += 1;
      } catch (err: any) {
        const statusCode = Number(err?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          staleRowIds.push(rowId);
        } else {
          console.warn('Web push delivery warning:', err?.message || err);
        }
      }
    })
  );

  if (staleRowIds.length > 0) {
    await supabase
      .from('question_responses')
      .delete()
      .in('id', staleRowIds)
      .eq('question_id', PUSH_QUESTION_ID);
  }

  sendJson(res, 200, {
    ok: true,
    configured: true,
    subscriptions: targets.length,
    sent: sentCount,
    pruned: staleRowIds.length,
  });
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
) {
  return handlePushRequest(req, res);
}
