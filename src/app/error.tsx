"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-sm place-content-center justify-items-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">Não foi possível carregar</h1>
      <p className="text-muted-foreground">Confira sua conexão e tente de novo.</p>
      <Button className="h-11" onClick={reset}>Tentar de novo</Button>
    </main>
  );
}
