import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification, WebPushError } from "web-push";
import { isPushEndpoint } from "./push-endpoint";
import type { Result } from "./types";

type Target = { endpoint: string; p256dh: string; auth: string };
export type PushMessage = { title: string; body: string; url: string };

function vapidDetails() {
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
  return publicKey && privateKey && subject
    ? { publicKey: publicKey.trim(), privateKey: privateKey.trim(), subject: subject.trim() }
    : null;
}

async function send({ endpoint, p256dh, auth }: Target, message: PushMessage) {
  const vapid = vapidDetails();
  if (!vapid) throw new Error("Faltam variáveis VAPID no servidor");
  await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
    vapidDetails: vapid, TTL: 86400, timeout: 8000,
  });
}

/** Envia uma notificação de teste e explica, para quem configura o site, o que impediu o envio. */
export async function sendTest(target: Target, message: PushMessage): Promise<Result> {
  try {
    await send(target, message);
    return { ok: true };
  } catch (error) {
    const status = error instanceof WebPushError ? error.statusCode : null;
    console.error("Falha no envio de teste", status ?? error);
    if (!vapidDetails()) return { ok: false, error: "Falta preencher VAPID_PRIVATE_KEY ou VAPID_SUBJECT na Vercel." };
    if (status === 400 || status === 401 || status === 403) {
      return { ok: false, error: "As chaves de notificação não formam um par. Gere um par novo e atualize as duas na Vercel." };
    }
    // Sem código de resposta, a biblioteca recusou as chaves ou o contato antes de enviar.
    if (status === null && error instanceof Error && /vapid|subject|key/i.test(error.message)) {
      return { ok: false, error: "Uma variável VAPID está em formato inválido na Vercel. O contato precisa começar com mailto:" };
    }
    return { ok: false, error: "O serviço de notificações não respondeu. Tente de novo em instantes." };
  }
}

export async function sendPush(supabase: SupabaseClient, targets: Target[], message: PushMessage) {
  if (!vapidDetails()) return;
  const gone: string[] = [];
  await Promise.all(targets.filter((t) => isPushEndpoint(t.endpoint)).map(async (target) => {
    try {
      await send(target, message);
    } catch (error) {
      if (error instanceof WebPushError && [404, 410].includes(error.statusCode)) gone.push(target.endpoint);
      else console.error("Falha ao enviar notificação", error instanceof WebPushError ? error.statusCode : error);
    }
  }));
  if (gone.length) await supabase.rpc("drop_push_subscriptions", { p_endpoints: gone });
}

export async function notifyOthers(supabase: SupabaseClient, message: PushMessage) {
  const { data, error } = await supabase.rpc("household_push_targets");
  if (error) return console.error(error);
  await sendPush(supabase, data as Target[], message);
}
