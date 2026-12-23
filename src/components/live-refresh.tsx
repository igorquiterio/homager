"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/** Mostra na hora o que os outros moradores mudaram, e recarrega quando o app volta para a tela. */
export function LiveRefresh({ householdId }: { householdId: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 400);
    };
    const onVisible = () => document.visibilityState === "visible" && refresh();
    let channel: RealtimeChannel | undefined;
    // O canal é privado: a sessão precisa estar na conexão antes de entrar nele.
    supabase.realtime.setAuth().then(() => {
      if (stopped) return;
      channel = supabase.channel(`casa:${householdId}`, { config: { private: true } })
        .on("broadcast", { event: "mudou" }, refresh)
        .subscribe();
    }).catch(console.error);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) supabase.removeChannel(channel);
    };
  }, [householdId, router]);
  return null;
}
