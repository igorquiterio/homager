import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification, WebPushError } from "web-push";
import { isPushEndpoint } from "./push-endpoint";

type Target = { endpoint: string; p256dh: string; auth: string };
export type PushMessage = { title: string; body: string; url: string };

function vapidDetails() {
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

export async function sendPush(supabase: SupabaseClient, targets: Target[], message: PushMessage) {
  const vapid = vapidDetails();
  if (!vapid) return;
  const gone: string[] = [];
  await Promise.all(targets.filter((t) => isPushEndpoint(t.endpoint)).map(async ({ endpoint, p256dh, auth }) => {
    try {
      await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
        vapidDetails: vapid, TTL: 86400, timeout: 8000,
      });
    } catch (error) {
      if (error instanceof WebPushError && [404, 410].includes(error.statusCode)) gone.push(endpoint);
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
