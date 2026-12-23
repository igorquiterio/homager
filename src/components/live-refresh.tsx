"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Mostra na hora o que os outros moradores mudaram. As telas usam os dados que já estão no aparelho, então também
 * confere com o servidor quando o app volta a aparecer e, se a conexão ao vivo caiu, a cada troca de tela.
 */
export function LiveRefresh({ householdId }: { householdId: string }) {
  const router = useRouter();
  const path = usePathname();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refresh = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => router.refresh(), 400);
  }, [router]);

  const live = useRef(false);
  const shown = useRef(path);
  useEffect(() => {
    if (shown.current === path) return;
    shown.current = path;
    if (!live.current) refresh();
  }, [path, refresh]);

  useEffect(() => {
    const supabase = createClient();
    let stopped = false;
    const onVisible = () => document.visibilityState === "visible" && refresh();
    let channel: RealtimeChannel | undefined;
    // O canal é privado: a sessão precisa estar na conexão antes de entrar nele.
    supabase.realtime.setAuth().then(() => {
      if (stopped) return;
      channel = supabase.channel(`casa:${householdId}`, { config: { private: true } })
        .on("broadcast", { event: "mudou" }, refresh)
        // O que mudou antes de a conexão abrir, ou enquanto ela caiu, não é reenviado.
        .subscribe((status) => {
          live.current = status === "SUBSCRIBED";
          if (live.current) refresh();
        });
    }).catch(console.error);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) supabase.removeChannel(channel);
    };
  }, [householdId, refresh]);
  return null;
}
