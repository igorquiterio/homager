import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-sm place-content-center justify-items-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">Isso não está mais aqui</h1>
      <p className="text-muted-foreground">O produto pode ter sido excluído por outra pessoa da casa.</p>
      <Button asChild className="h-11"><Link href="/">Ver o estoque</Link></Button>
    </main>
  );
}
