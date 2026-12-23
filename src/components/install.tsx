"use client";

import { DownloadIcon, PlusSquareIcon, ShareIcon, XIcon } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

type InstallEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };
declare global {
  interface Window {
    __install?: InstallEvent;
  }
}

type Mode = "none" | "installed" | "prompt" | "ios" | "menu";

function readMode(): Mode {
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
  if (standalone) return "installed";
  if (window.__install) return "prompt";
  // iPadOS se apresenta como Mac; o toque diferencia.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return "ios";
  return /Android/.test(navigator.userAgent) ? "menu" : "none";
}

function subscribe(notify: () => void) {
  addEventListener("installready", notify);
  addEventListener("appinstalled", notify);
  return () => {
    removeEventListener("installready", notify);
    removeEventListener("appinstalled", notify);
  };
}

export const useInstallMode = () => useSyncExternalStore<Mode>(subscribe, readMode, () => "none");

const DISMISSED = "instalar-dispensado";
const readDismissed = () => localStorage.getItem(DISMISSED) === "1";

/** dismissible: a faixa pode ser fechada. Na tela da casa ela fica sempre disponível. */
export function InstallCard({ dismissible = false }: { dismissible?: boolean }) {
  const mode = useInstallMode();
  const stored = useSyncExternalStore(() => () => {}, readDismissed, () => true);
  const [closed, setClosed] = useState(false);
  if (mode === "none" || mode === "installed" || (dismissible && (stored || closed))) return null;

  return (
    <section aria-label="Instalar o aplicativo" className="relative grid gap-3 rounded-xl border bg-card p-4">
      <div className="pr-8">
        <h2 className="text-lg font-semibold">Instale o homager no celular</h2>
        <p className="text-sm text-muted-foreground">Abre direto da tela inicial e pode avisar quando algo estiver acabando.</p>
      </div>
      {mode === "prompt" && (
        <Button className="h-11 justify-self-start" onClick={async () => {
          await window.__install?.prompt();
          // O navegador só deixa usar o mesmo convite uma vez.
          window.__install = undefined;
          dispatchEvent(new Event("installready"));
        }}>
          <DownloadIcon /> Instalar
        </Button>
      )}
      {mode === "ios" && (
        <ol className="grid gap-2 text-sm">
          <li className="flex items-center gap-2"><ShareIcon className="size-5 shrink-0 text-primary" /> Toque em Compartilhar no navegador.</li>
          <li className="flex items-center gap-2"><PlusSquareIcon className="size-5 shrink-0 text-primary" /> Escolha “Adicionar à Tela de Início”.</li>
          <li className="flex items-center gap-2"><DownloadIcon className="size-5 shrink-0 text-primary" /> Abra o homager pelo ícone novo.</li>
        </ol>
      )}
      {mode === "menu" && <p className="text-sm">Abra o menu do navegador e toque em “Instalar app” ou “Adicionar à tela inicial”.</p>}
      {dismissible && (
        <Button variant="ghost" size="icon" className="absolute top-2 right-2 size-10" aria-label="Agora não"
          onClick={() => { localStorage.setItem(DISMISSED, "1"); setClosed(true); }}>
          <XIcon />
        </Button>
      )}
    </section>
  );
}
