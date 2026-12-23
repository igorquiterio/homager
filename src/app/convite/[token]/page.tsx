import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { EntryShell } from "@/components/entry-shell";
import { Button } from "@/components/ui/button";
import { getMembership } from "@/lib/household";
import { createClient } from "@/lib/supabase/server";
import { AcceptInvite } from "./accept-invite";

export const metadata: Metadata = { title: "Convite", referrer: "no-referrer" };

export default async function InvitePage({ params }: PageProps<"/convite/[token]">) {
  await connection();
  const { token } = await params;
  const supabase = await createClient();
  const [membership, { data: name, error }] = await Promise.all([
    getMembership(),
    supabase.rpc("get_invite", { p_token: token }),
  ]);
  if (error) throw error;

  const home = <Button asChild className="h-12 text-base"><Link href="/">Ir para o início</Link></Button>;
  if (!name) return <EntryShell title="Este convite não vale mais" text="Ele expirou ou foi trocado por outro. Peça um link novo ao admin da casa.">{home}</EntryShell>;
  if (membership) {
    return (
      <EntryShell title={`Você já está em ${membership.householdName}`}
        text={membership.householdName === name ? "Está tudo certo, é só entrar." : `Para entrar em ${name}, saia antes da casa atual, na aba Casa, e abra este link de novo.`}>
        {home}
      </EntryShell>
    );
  }
  return (
    <EntryShell title={`Entrar em ${name}`} text="Você vai ver e editar o estoque e a lista de compras junto com quem já está na casa.">
      <AcceptInvite token={token} />
    </EntryShell>
  );
}
