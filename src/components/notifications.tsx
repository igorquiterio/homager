"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { savePushSubscription } from "@/app/actions";
import { useInstallMode } from "@/components/install";
import { Switch } from "@/components/ui/switch";
import { dropDevice } from "@/lib/device";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const keyBytes = (base64url: string) =>
  Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function register() {
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

async function save(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  return savePushSubscription(endpoint!, keys!.p256dh, keys!.auth);
}

export function Notifications() {
  const install = useInstallMode();
  const [state, setState] = useState<"checking" | "unsupported" | "blocked" | "off" | "on">("checking");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) return "unsupported";
      if (Notification.permission === "denied") return "blocked";
      const registration = await navigator.serviceWorker.getRegistration();
      return (await registration?.pushManager.getSubscription()) ? "on" : "off";
    })().then(setState, () => setState("unsupported"));
  }, []);

  async function toggle(on: boolean) {
    setBusy(true);
    try {
      if (on) {
        // O pedido de permissão precisa vir direto do toque, principalmente no iPhone.
        const permission = await Notification.requestPermission();
        if (permission !== "granted") return setState(permission === "denied" ? "blocked" : "off");
        const registration = await register();
        const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) });
        const result = await save(subscription);
        if (!result.ok) {
          await subscription.unsubscribe();
          return void toast.error(result.error);
        }
        setState("on");
      } else {
        await dropDevice();
        setState("off");
      }
    } catch (error) {
      console.error(error);
      toast.error("Não foi possível mudar as notificações. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const help = !VAPID
    ? "As notificações ainda não foram configuradas neste site."
    : state === "unsupported"
      ? install === "ios"
        ? "No iPhone, os avisos só funcionam com o homager instalado na tela inicial."
        : "Este navegador não recebe notificações."
      : state === "blocked"
        ? "Os avisos estão bloqueados. Libere nas configurações do celular para este site."
        : "Você recebe um aviso neste aparelho quando outra pessoa da casa usar algo e ele chegar à quantidade mínima.";

  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor="avisos" className="grid gap-0.5">
        <span className="font-medium">Avisar quando algo estiver acabando</span>
        <span className="text-sm text-muted-foreground">{help}</span>
      </label>
      <Switch id="avisos" className="mt-1" checked={state === "on"} onCheckedChange={toggle}
        disabled={busy || !VAPID || !["on", "off"].includes(state)} />
    </div>
  );
}
