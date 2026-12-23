"use client";

import { LinkIcon, LogOutIcon, PencilIcon, Share2Icon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createInvite, leaveHousehold, removeMember, renameHousehold, signOut, transferAdmin } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Band, PageHeader } from "@/components/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { dropDevice } from "@/lib/device";

export type Member = {
  user_id: string;
  role: "admin" | "member";
  profiles: { name: string; email: string | null; avatar_url: string | null };
};

const LIMIT = 3;

export function Household({ householdName, isAdmin, userId, members, children }: {
  householdName: string;
  isAdmin: boolean;
  userId: string;
  members: Member[];
  children: React.ReactNode;
}) {
  const alone = members.length === 1;
  return (
    <>
      {isAdmin ? <Rename name={householdName} /> : <PageHeader title={householdName} />}
      <div className="mt-6 grid gap-10">
        <section className="grid gap-4">
          <h2 className="text-lg font-semibold">Quem mora aqui <span className="font-sans text-sm font-normal text-muted-foreground">{members.length} de {LIMIT}</span></h2>
          <ul className="divide-y rounded-xl border bg-card">
            {members.map(({ user_id, role, profiles: { name, email, avatar_url } }) => (
              <li key={user_id} className="grid gap-2 p-4">
                <div className="flex items-center gap-3">
                  <Avatar className="size-11">
                    <AvatarImage src={avatar_url ?? undefined} alt="" referrerPolicy="no-referrer" />
                    <AvatarFallback className="bg-pot-fill font-heading text-lg font-semibold text-foreground">{name.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{name}{user_id === userId && " (você)"}</p>
                    <p className="truncate text-sm text-muted-foreground">{email}</p>
                  </div>
                  {role === "admin" && <Badge variant="secondary">Admin</Badge>}
                </div>
                {isAdmin && user_id !== userId && (
                  <div className="flex flex-wrap gap-2 pl-13">
                    <ConfirmButton variant="outline" className="h-10" title={`Tornar ${name} admin?`} confirm="Tornar admin"
                      description="A casa tem um admin só: você deixa de poder convidar e remover pessoas." onConfirm={() => transferAdmin(user_id)}>Tornar admin</ConfirmButton>
                    <ConfirmButton variant="outline" className="h-10 text-destructive" title={`Remover ${name}?`} confirm="Remover"
                      description="A pessoa perde o acesso ao estoque e à lista desta casa na hora." onConfirm={() => removeMember(user_id)}>Remover</ConfirmButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {isAdmin && (members.length < LIMIT
            ? <Invite householdName={householdName} />
            : <p className="text-sm text-muted-foreground">A casa está completa. Para convidar outra pessoa, remova alguém antes.</p>)}
        </section>

        {children}

        <section className="grid justify-items-start gap-1">
          <Button variant="ghost" className="-ml-3 h-11" onClick={async () => { await dropDevice(); await signOut(); }}><LogOutIcon /> Sair da conta</Button>
          {(alone || !isAdmin) && (
            <ConfirmButton variant="ghost" className="-ml-3 h-11 text-destructive"
              title={alone ? `Apagar ${householdName}?` : `Sair de ${householdName}?`} confirm={alone ? "Apagar a casa" : "Sair da casa"}
              description={alone
                ? "Você é a única pessoa aqui. O estoque, a lista e o histórico serão apagados. Não dá para desfazer."
                : "Você perde o acesso ao estoque e à lista. Para voltar, precisará de um convite novo."}
              onConfirm={leaveHousehold}>{alone ? "Apagar a casa" : "Sair da casa"}</ConfirmButton>
          )}
        </section>
      </div>
    </>
  );
}

function Rename({ name }: { name: string }) {
  const [text, setText] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (text === null) {
    return (
      <PageHeader title={name} action={
        <Button variant="ghost" size="icon" className="size-11 hover:bg-band-shelf hover:text-band-foreground dark:hover:bg-band-shelf"
          aria-label="Mudar o nome da casa" onClick={() => setText(name)}><PencilIcon className="size-5" /></Button>
      } />
    );
  }
  return (
    <Band>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await renameHousehold(text);
          if (!result.ok) return void toast.error(result.error);
          setText(null);
        });
      }}>
        <Input autoFocus aria-label="Nome da casa" className="h-11 border-transparent bg-card text-foreground dark:bg-card" maxLength={60} required value={text} onChange={(e) => setText(e.target.value)} />
        <Button className="h-11 bg-band-foreground text-band hover:bg-band-foreground/90" disabled={pending || !text.trim()}>{pending && <Spinner />} Salvar</Button>
      </form>
    </Band>
  );
}

function Invite({ householdName }: { householdName: string }) {
  const [link, setLink] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function share(url: string) {
    // Compartilhar pode falhar se a pessoa fechar a janela; o link continua na tela.
    if (navigator.share) return navigator.share({ title: `Convite para ${householdName}`, url }).catch(() => {});
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copiado");
    } catch {
      toast.error("Não foi possível copiar. Selecione o link e copie à mão.");
    }
  }

  if (link) {
    return (
      <div className="grid gap-2">
        <div className="flex gap-2">
          <Input readOnly aria-label="Link do convite" className="h-11" value={link} onFocus={(e) => e.target.select()} />
          <Button className="h-11" onClick={() => share(link)}><Share2Icon /> Enviar</Button>
        </div>
        <p className="text-sm text-muted-foreground">Vale por 7 dias, para quem tiver o link. Gerar outro cancela este.</p>
      </div>
    );
  }
  return (
    <Button variant="outline" className="h-11 justify-self-start" disabled={pending} onClick={() => startTransition(async () => {
      const result = await createInvite();
      if (!result.ok) return void toast.error(result.error);
      setLink(`${location.origin}/convite/${result.token}`);
    })}>{pending ? <Spinner /> : <LinkIcon />} Gerar link de convite</Button>
  );
}
