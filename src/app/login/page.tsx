import type { Metadata } from "next";
import { Suspense } from "react";
import { EntryShell } from "@/components/entry-shell";
import { InstallCard } from "@/components/install";
import { safePath } from "@/lib/redirect";
import { GoogleButton } from "./google-button";

export const metadata: Metadata = { title: "Entrar" };

const TITLE = "Saiba o que tem em casa";
const TEXT = "Controle o estoque com quem mora com você. A lista de compras se escreve sozinha.";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return <Suspense fallback={<EntryShell title={TITLE} text={TEXT}>{null}</EntryShell>}><Login searchParams={searchParams} /></Suspense>;
}

async function Login({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { next, erro } = await searchParams;
  const path = safePath(typeof next === "string" ? next : null);
  return (
    <EntryShell title={TITLE}
      text={path.startsWith("/convite/")
        ? "Você recebeu um convite. Entre com o Google para fazer parte da casa."
        : TEXT}>
      <div className="grid gap-3">
        {erro && <p role="alert" className="text-sm text-destructive">O login não foi concluído. Tente de novo.</p>}
        <GoogleButton next={path} />
      </div>
      <InstallCard dismissible />
    </EntryShell>
  );
}
