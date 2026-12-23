import type { Metadata } from "next";
import { EntryShell } from "@/components/entry-shell";
import { InstallCard } from "@/components/install";
import { safePath } from "@/lib/redirect";
import { GoogleButton } from "./google-button";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, erro } = await searchParams;
  const path = safePath(typeof next === "string" ? next : null);
  return (
    <EntryShell title="Saiba o que tem em casa"
      text={path.startsWith("/convite/")
        ? "Você recebeu um convite. Entre com o Google para fazer parte da casa."
        : "Controle o estoque com quem mora com você. A lista de compras se escreve sozinha."}>
      <div className="grid gap-3">
        {erro && <p role="alert" className="text-sm text-destructive">O login não foi concluído. Tente de novo.</p>}
        <GoogleButton next={path} />
      </div>
      <InstallCard dismissible />
    </EntryShell>
  );
}
