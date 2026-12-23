import { createECDH, randomBytes } from "node:crypto";
import { generateVAPIDKeys } from "web-push";
import { expect, it, vi } from "vitest";

const sendNotification = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("web-push", async (original) => ({ ...(await original<typeof import("web-push")>()), sendNotification }));

it("envia para cada aparelho e apaga os que não existem mais", async () => {
  const { sendPush } = await import("./push");
  const { WebPushError, generateRequestDetails } = await import("web-push");
  const vapid = generateVAPIDKeys();
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", vapid.publicKey);
  vi.stubEnv("VAPID_PRIVATE_KEY", vapid.privateKey);
  vi.stubEnv("VAPID_SUBJECT", "mailto:teste@example.com");
  sendNotification.mockImplementation(async (subscription, payload, options) => {
    // Monta o pedido de verdade: valida chaves, assinatura e opções.
    generateRequestDetails(subscription, payload, options);
    if (subscription.endpoint.endsWith("velho")) {
      throw new (WebPushError as unknown as new (...args: unknown[]) => Error)("gone", 410, {}, "", subscription.endpoint);
    }
  });
  const device = (endpoint: string) => {
    const ecdh = createECDH("prime256v1");
    return { endpoint, p256dh: ecdh.generateKeys("base64url"), auth: randomBytes(16).toString("base64url") };
  };
  const rpc = vi.fn(async () => ({ error: null }));
  await sendPush({ rpc } as never, [
    device("https://fcm.googleapis.com/novo"), device("https://web.push.apple.com/velho"), device("https://127.0.0.1/interno"),
  ], { title: "Café está acabando", body: "Resta 1 pacote.", url: "/lista" });
  expect(sendNotification).toHaveBeenCalledTimes(2);
  expect(rpc).toHaveBeenCalledExactlyOnceWith("drop_push_subscriptions", { p_endpoints: ["https://web.push.apple.com/velho"] });
});

it("o envio de teste diz o que está errado na configuração", async () => {
  const { sendTest } = await import("./push");
  const { WebPushError } = await import("web-push");
  const target = { endpoint: "https://fcm.googleapis.com/x", p256dh: "k", auth: "a" };
  const message = { title: "t", body: "b", url: "/" };
  const failWith = (error: Error) => sendNotification.mockImplementationOnce(async () => { throw error; });
  failWith(new (WebPushError as unknown as new (...args: unknown[]) => Error)("x", 403, {}, "", target.endpoint));
  expect(await sendTest(target, message)).toMatchObject({ ok: false, error: expect.stringContaining("não formam um par") });
  failWith(new Error("Vapid subject is not a valid URL."));
  expect(await sendTest(target, message)).toMatchObject({ ok: false, error: expect.stringContaining("mailto:") });
  vi.stubEnv("VAPID_PRIVATE_KEY", "");
  expect(await sendTest(target, message)).toMatchObject({ ok: false, error: expect.stringContaining("VAPID_PRIVATE_KEY") });
});
