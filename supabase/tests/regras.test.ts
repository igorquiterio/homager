// Roda contra o Supabase local: `npx supabase start` e depois `npm run test:db`.
import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

const status = execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const { API_URL: url, PUBLISHABLE_KEY: publishable, SECRET_KEY: secret } = JSON.parse(status);
const options = { auth: { persistSession: false, autoRefreshToken: false } };

type Person = { id: string; db: SupabaseClient };

async function person(name: string): Promise<Person> {
  const admin = createClient(url, secret, options);
  const email = `${name}-${crypto.randomUUID()}@teste.local`;
  const password = crypto.randomUUID();
  const created = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name: name },
  });
  if (created.error) throw created.error;
  const db = createClient(url, publishable, options);
  const signed = await db.auth.signInWithPassword({ email, password });
  if (signed.error) throw signed.error;
  return { id: created.data.user.id, db };
}

async function rpc(p: Person, fn: string, args: object = {}) {
  const { data, error } = await p.db.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}

async function newProduct(p: Person, extra: object = {}, quantity = 0, codes: string[] = []) {
  const data = { name: "Papel higiênico", category: "Limpeza", unit: "pacote", ...extra };
  return (await rpc(p, "save_product", { p_id: null, p_data: data, p_quantity: quantity, p_codes: codes })).id as string;
}

const batch = (direction: "in" | "out", items: object[], request = crypto.randomUUID()) => ({
  p_request_id: request, p_direction: direction, p_source: "manual", p_items: items,
});

let ana: Person, bia: Person, caio: Person, davi: Person, estranho: Person;
let casa: string;

beforeAll(async () => {
  [ana, bia, caio, davi, estranho] = await Promise.all(["ana", "bia", "caio", "davi", "estranho"].map(person));
  casa = await rpc(ana, "create_household", { p_name: "Casa da Ana" });
  await rpc(estranho, "create_household", { p_name: "Outra casa" });
}, 30_000);

describe("casa", () => {
  it("aceita no máximo 3 pessoas, mesmo com convites simultâneos", async () => {
    const token = await rpc(ana, "create_invite");
    expect(await rpc(bia, "get_invite", { p_token: token })).toBe("Casa da Ana");
    const results = await Promise.allSettled([bia, caio, davi].map((p) => rpc(p, "accept_invite", { p_token: token })));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect(String((results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason)).toContain("CASA_CHEIA");
    // Deixa Bia e Caio dentro, seja qual for a ordem de chegada.
    await rpc(ana, "remove_member", { p_user_id: davi.id });
    const novo = await rpc(ana, "create_invite");
    for (const p of [bia, caio]) await rpc(p, "accept_invite", { p_token: novo });
    const { data } = await ana.db.from("household_members").select("role");
    expect(data!.map((m) => m.role).sort()).toEqual(["admin", "member", "member"]);
  });

  it("só o admin convida e remove", async () => {
    await expect(rpc(bia, "create_invite")).rejects.toThrow("SOMENTE_ADMIN");
    await expect(rpc(bia, "remove_member", { p_user_id: caio.id })).rejects.toThrow("SOMENTE_ADMIN");
    expect((await bia.db.from("household_members").insert({ user_id: davi.id, household_id: casa })).error).toBeTruthy();
    expect((await bia.db.from("household_members").update({ role: "admin" }).eq("user_id", bia.id)).error).toBeTruthy();
    expect((await bia.db.from("household_invites").select()).data).toEqual([]);
  });

  it("link antigo deixa de valer quando um novo é gerado", async () => {
    const antigo = await rpc(ana, "create_invite");
    await rpc(ana, "create_invite");
    expect(await rpc(davi, "get_invite", { p_token: antigo })).toBeNull();
    await expect(rpc(davi, "accept_invite", { p_token: antigo })).rejects.toThrow("CONVITE_INVALIDO");
  });

  it("passa o papel de admin e devolve", async () => {
    await expect(rpc(ana, "leave_household")).rejects.toThrow("ADMIN_NAO_SAI");
    await rpc(ana, "transfer_admin", { p_user_id: bia.id });
    await expect(rpc(ana, "create_invite")).rejects.toThrow("SOMENTE_ADMIN");
    await rpc(bia, "transfer_admin", { p_user_id: ana.id });
  });
});

describe("isolamento entre casas", () => {
  it("outra casa não vê nem altera nada", async () => {
    const id = await newProduct(ana);
    for (const table of ["products", "household_members", "shopping_items", "stock_movements", "profiles"]) {
      const { data } = await estranho.db.from(table).select("*");
      expect(JSON.stringify(data)).not.toContain(ana.id);
      expect(JSON.stringify(data)).not.toContain(casa);
    }
    expect((await estranho.db.from("products").delete().eq("id", id).select()).data).toEqual([]);
    expect((await estranho.db.from("shopping_items").insert({ household_id: casa, name: "x" })).error).toBeTruthy();
    await expect(rpc(estranho, "save_product", {
      p_id: id, p_data: { name: "x", category: "Outros", unit: "un" }, p_quantity: 1, p_codes: [],
    })).rejects.toThrow("PRODUTO_NAO_ENCONTRADO");
    await expect(rpc(estranho, "set_stock", { p_product_id: id, p_quantity: 1 })).rejects.toThrow("PRODUTO_NAO_ENCONTRADO");
    await expect(rpc(estranho, "apply_stock_batch", batch("in", [{ product_id: id, quantity: 1 }]))).rejects.toThrow("PRODUTO_NAO_ENCONTRADO");
  });

  it("quem não entrou não lê nada", async () => {
    const anon = createClient(url, publishable, options);
    expect((await anon.from("products").select()).error).toBeTruthy();
    expect((await anon.rpc("get_invite", { p_token: "x" })).error).toBeTruthy();
    expect((await ana.db.from("push_subscriptions").select()).error).toBeTruthy();
  });
});

describe("tempo real", () => {
  it("só quem mora na casa ouve o canal dela", async () => {
    const join = async (p: Person) => {
      await p.db.realtime.setAuth();
      const channel = p.db.channel(`casa:${casa}`, { config: { private: true } });
      // Recusado pelo servidor, o cliente fica tentando de novo sem avisar; daí o prazo.
      const status = await new Promise<string>((resolve) => {
        channel.subscribe(resolve);
        setTimeout(() => resolve("RECUSADO"), 2500);
      });
      await p.db.removeAllChannels();
      return status;
    };
    expect(await join(ana)).toBe("SUBSCRIBED");
    expect(await join(estranho)).not.toBe("SUBSCRIBED");
  });
});

describe("estoque", () => {
  it("avisa uma vez, ao chegar à mínima", async () => {
    const id = await newProduct(ana, { unit: "un", units_per_package: 16, min_quantity: 4, ideal_quantity: 16 });
    expect(await rpc(ana, "apply_stock_batch", batch("in", [{ product_id: id, quantity: 16 }]))).toEqual([]);
    expect(await rpc(bia, "set_stock", { p_product_id: id, p_quantity: 5 })).toEqual([]);
    const low = await rpc(bia, "apply_stock_batch", batch("out", [{ product_id: id, quantity: 1 }]));
    expect(low).toMatchObject([{ product_id: id, quantity: 4 }]);
    expect(await rpc(bia, "apply_stock_batch", batch("out", [{ product_id: id, quantity: 1 }]))).toEqual([]);
  });

  it("a mesma confirmação enviada duas vezes conta uma vez", async () => {
    const id = await newProduct(ana);
    const args = batch("in", [{ product_id: id, quantity: 2 }]);
    await Promise.all([rpc(ana, "apply_stock_batch", args), rpc(ana, "apply_stock_batch", args)]);
    expect((await ana.db.from("products").select("quantity").eq("id", id).single()).data!.quantity).toBe(2);
  });

  it("não perde baixas simultâneas e não fica negativo", async () => {
    const id = await newProduct(ana);
    await rpc(ana, "set_stock", { p_product_id: id, p_quantity: 5 });
    await Promise.all([ana, bia, caio].map((p) => rpc(p, "apply_stock_batch", batch("out", [{ product_id: id, quantity: 1 }]))));
    const read = async () => (await ana.db.from("products").select("quantity").eq("id", id).single()).data!.quantity;
    expect(await read()).toBe(2);
    await rpc(ana, "apply_stock_batch", batch("out", [{ product_id: id, quantity: 9 }]));
    expect(await read()).toBe(0);
  });

  it("lote cria produto com código, limpa a lista e é tudo ou nada", async () => {
    const id = await newProduct(ana);
    await ana.db.from("shopping_items").insert({ household_id: casa, product_id: id, quantity: 3 });
    const code = String(Date.now()).padStart(13, "0");
    await expect(rpc(ana, "apply_stock_batch", batch("in", [
      { new: { name: "Fantasma" }, quantity: 1 }, { product_id: crypto.randomUUID(), quantity: 1 },
    ]))).rejects.toThrow("PRODUTO_NAO_ENCONTRADO");
    expect((await ana.db.from("products").select().eq("name", "Fantasma")).data).toEqual([]);
    await rpc(ana, "apply_stock_batch", batch("in", [
      { product_id: id, quantity: 3 }, { new: { name: "Café" }, barcode: code, quantity: 2 },
    ]));
    expect((await ana.db.from("shopping_items").select().eq("product_id", id)).data).toEqual([]);
    const { data } = await ana.db.from("product_barcodes").select("products(name, quantity)").eq("code", code).single();
    expect(data!.products).toEqual({ name: "Café", quantity: 2 });
  });

  it("a quantidade não muda por fora das funções", async () => {
    const id = await newProduct(ana);
    expect((await ana.db.from("products").update({ quantity: 99 }).eq("id", id)).error).toBeTruthy();
    expect((await ana.db.from("stock_movements").insert({ household_id: casa, product_id: id, delta: 1, quantity_after: 1 })).error).toBeTruthy();
  });

  it("não repete código em dois produtos nem deixa produto pela metade", async () => {
    await newProduct(ana, {}, 1, ["12345678"]);
    await expect(newProduct(ana, { name: "Repetido" }, 1, ["12345678"])).rejects.toThrow("CODIGO_EM_USO");
    expect((await ana.db.from("products").select().eq("name", "Repetido")).data).toEqual([]);
  });

  it("ideal precisa ser maior que a mínima", async () => {
    await expect(newProduct(ana, { min_quantity: 4, ideal_quantity: 4 })).rejects.toThrow("products_reposicao");
    await expect(newProduct(ana, { min_quantity: 4 })).rejects.toThrow("products_reposicao");
  });
});

describe("notificações", () => {
  it("lista só os aparelhos dos outros moradores", async () => {
    const save = (p: Person, name: string) => rpc(p, "save_push_subscription", {
      p_endpoint: `https://fcm.googleapis.com/${name}-${p.id}`, p_p256dh: "k", p_auth: "a",
    });
    await Promise.all([save(ana, "ana"), save(bia, "bia"), save(estranho, "fora")]);
    const targets = await rpc(ana, "household_push_targets");
    expect(targets.map((t: { endpoint: string }) => t.endpoint)).toEqual([`https://fcm.googleapis.com/bia-${bia.id}`]);
    await rpc(estranho, "drop_push_subscriptions", { p_endpoints: [targets[0].endpoint] });
    expect(await rpc(ana, "household_push_targets")).toHaveLength(1);
    await rpc(ana, "remove_member", { p_user_id: bia.id });
    expect(await rpc(ana, "household_push_targets")).toEqual([]);
  });
});
