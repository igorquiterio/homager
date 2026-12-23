"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { errorMessage } from "@/lib/errors";
import { getUserId, requireMembership } from "@/lib/household";
import { notifyOthers, sendTest } from "@/lib/push";
import { isPushEndpoint } from "@/lib/push-endpoint";
import { safePath } from "@/lib/redirect";
import { formatQuantity } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import type { Result, Unit } from "@/lib/types";

// Quem pode fazer o quê é decidido no banco (políticas e funções), a partir da sessão de quem chama.

type LowProduct = { product_id: string; name: string; quantity: number; unit: Unit };

async function run(fn: string, args: object = {}): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, error: errorMessage(error) };
  refresh();
  return { ok: true };
}

async function notifyLow(low: LowProduct[]) {
  if (!low.length) return;
  const supabase = await createClient();
  after(() =>
    notifyOthers(supabase, {
      title: low.length === 1 ? `${low[0].name} está acabando` : `${low.length} produtos estão acabando`,
      body: low.length === 1
        ? `Restam ${formatQuantity(low[0].quantity, low[0].unit)}. Já está na lista de compras.`
        : `${low.map((p) => p.name).slice(0, 5).join(", ")}. Já estão na lista de compras.`,
      url: "/lista",
    }),
  );
}

// Estoque ------------------------------------------------------------------

export type BatchItem = {
  product_id?: string;
  new?: { name: string; brand?: string | null; category?: string; unit?: Unit; image_url?: string | null };
  barcode?: string | null;
  quantity: number;
};

export async function applyBatch(input: {
  requestId: string;
  direction: "in" | "out";
  source: "manual" | "scan" | "shopping";
  items: BatchItem[];
  /** Itens da lista de compras sem produto, que só saem da lista. */
  removeFromList?: string[];
}): Promise<Result> {
  const supabase = await createClient();
  if (input.items.length) {
    const { data, error } = await supabase.rpc("apply_stock_batch", {
      p_request_id: input.requestId, p_direction: input.direction, p_source: input.source, p_items: input.items,
    });
    if (error) return { ok: false, error: errorMessage(error) };
    await notifyLow(data as LowProduct[]);
  }
  if (input.removeFromList?.length) {
    const { error } = await supabase.from("shopping_items").delete().in("id", input.removeFromList);
    if (error) return { ok: false, error: errorMessage(error) };
  }
  refresh();
  return { ok: true };
}

export type ProductInput = {
  name: string;
  brand: string | null;
  category: string;
  unit: Unit;
  units_per_package: number | null;
  min_quantity: number | null;
  ideal_quantity: number | null;
  image_url: string | null;
};

export async function saveProduct(id: string | null, input: ProductInput, quantity: number, codes: string[]): Promise<Result> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_product", {
    p_id: id, p_data: input, p_quantity: quantity, p_codes: codes,
  });
  if (error) return { ok: false, error: errorMessage(error) };
  if (data.low) await notifyLow([{ product_id: data.id, name: input.name, quantity, unit: input.unit }]);
  refresh();
  return { ok: true };
}

export async function deleteProduct(id: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) return { ok: false, error: errorMessage(error) };
  refresh();
  return { ok: true };
}

// Lista de compras -----------------------------------------------------------

export async function addToList(target: { productId: string } | { name: string }, quantity: number): Promise<Result> {
  const { householdId } = await requireMembership();
  const supabase = await createClient();
  const row = {
    household_id: householdId,
    product_id: "productId" in target ? target.productId : null,
    name: "name" in target ? target.name.trim().slice(0, 120) : null,
    quantity,
  };
  const { error } = await supabase.from("shopping_items").insert(row);
  if (error?.code === "23505") return { ok: false, error: "Este produto já está na lista." };
  if (error) return { ok: false, error: errorMessage(error) };
  refresh();
  return { ok: true };
}

export async function removeFromList(id: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.from("shopping_items").delete().eq("id", id);
  if (error) return { ok: false, error: errorMessage(error) };
  refresh();
  return { ok: true };
}

// Casa -------------------------------------------------------------------------

export async function createHousehold(name: string): Promise<Result> {
  return run("create_household", { p_name: name });
}

export async function renameHousehold(name: string): Promise<Result> {
  const { householdId } = await requireMembership();
  const supabase = await createClient();
  const { data, error } = await supabase.from("households").update({ name: name.trim() }).eq("id", householdId).select("id");
  if (error) return { ok: false, error: errorMessage(error) };
  if (!data.length) return { ok: false, error: "Só o admin da casa pode fazer isso." };
  refresh();
  return { ok: true };
}

export async function createInvite(): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invite");
  return error ? { ok: false, error: errorMessage(error) } : { ok: true, token: data };
}

export const acceptInvite = async (token: string) => run("accept_invite", { p_token: token });
export const removeMember = async (userId: string) => run("remove_member", { p_user_id: userId });
export const transferAdmin = async (userId: string) => run("transfer_admin", { p_user_id: userId });
export const leaveHousehold = async () => run("leave_household");

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function signInWithGoogle(origin: string, next: string): Promise<Result> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${new URL(origin).origin}/auth/callback?next=${encodeURIComponent(safePath(next))}` },
  });
  if (error || !data.url) return { ok: false, error: "O Google não respondeu. Tente de novo." };
  redirect(data.url);
}

// Notificações -------------------------------------------------------------------

export async function savePushSubscription(endpoint: string, p256dh: string, auth: string): Promise<Result> {
  await getUserId();
  if (!isPushEndpoint(endpoint)) return { ok: false, error: "Este navegador usa um serviço de notificações sem suporte." };
  // O teste vem antes de gravar: ligado precisa significar que os avisos chegam.
  const test = await sendTest({ endpoint, p256dh, auth }, {
    title: "Notificações ativadas",
    body: "Você será avisado aqui quando algo estiver acabando.",
    url: "/casa",
  });
  if (!test.ok) return test;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth });
  return error ? { ok: false, error: errorMessage(error) } : { ok: true };
}

export async function dropPushSubscription(endpoint: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("drop_push_subscriptions", { p_endpoints: [endpoint] });
  return error ? { ok: false, error: errorMessage(error) } : { ok: true };
}
