"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createHousehold, signOut } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";

export function NewHousehold() {
  const [name, setName] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <form className="grid gap-3" onSubmit={(e) => {
      e.preventDefault();
      // Com a casa criada, a página se recarrega e leva ao estoque.
      startTransition(async () => {
        const result = await createHousehold(name);
        if (!result.ok) toast.error(result.error);
      });
    }}>
      <Label htmlFor="casa">Nome da casa</Label>
      <Input id="casa" className="h-12" maxLength={60} required placeholder="Apê do centro" value={name} onChange={(e) => setName(e.target.value)} />
      <Button className="h-12 text-base" disabled={pending || !name.trim()}>{pending && <Spinner />} Criar casa</Button>
      <Button type="button" variant="ghost" className="h-11" onClick={() => signOut()}>Entrar com outra conta</Button>
    </form>
  );
}
