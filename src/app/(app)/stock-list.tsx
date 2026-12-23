"use client";

import { MinusIcon, PlusIcon, ScanBarcodeIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { applyBatch } from "@/app/actions";
import { Level } from "@/components/level";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { formatQuantity, isLow } from "@/lib/stock";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

const LOW = "Acabando";
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function StockList({ householdName, products }: { householdName: string; products: Product[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string | null>(null);

  if (!products.length) {
    return (
      <>
        <PageHeader title={householdName} />
        <Empty className="rounded-xl border bg-card">
          <EmptyHeader>
            <EmptyTitle className="font-heading text-xl">Seu estoque começa aqui</EmptyTitle>
            <EmptyDescription>Escaneie os códigos de barras do que já tem em casa, um atrás do outro, ou cadastre à mão.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild className="h-11 w-full"><Link href="/escanear"><ScanBarcodeIcon /> Escanear produtos</Link></Button>
            <Button asChild variant="outline" className="h-11 w-full"><Link href="/produtos/novo">Cadastrar à mão</Link></Button>
          </EmptyContent>
        </Empty>
      </>
    );
  }

  const low = products.filter(isLow);
  const categories = [...new Set(products.map((p) => p.category))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const filters = [...(low.length ? [LOW] : []), ...(categories.length > 1 ? categories : [])];
  // Um filtro que deixou de existir (o último item foi reposto) não pode esconder tudo.
  const active = filter && filters.includes(filter) ? filter : null;
  const needle = fold(query.trim());
  const shown = products.filter((p) =>
    (!active || (active === LOW ? isLow(p) : p.category === active))
    && (!needle || fold(`${p.name} ${p.brand ?? ""}`).includes(needle) || p.product_barcodes.some((b) => b.code === query.trim())));

  return (
    <>
      <PageHeader title={householdName}
        detail={low.length ? `${low.length} de ${products.length} produtos acabando` : `${products.length} ${products.length === 1 ? "produto" : "produtos"} em dia`}>
        <Button asChild className="h-11"><Link href="/produtos/novo"><PlusIcon /> Produto</Link></Button>
      </PageHeader>

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-3 left-3 size-5 text-muted-foreground" />
        <Input type="search" aria-label="Buscar no estoque" placeholder="Buscar no estoque" className="h-11 bg-card pl-10"
          value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {filters.length > 0 && (
        <div role="group" aria-label="Filtrar" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
          {filters.map((name) => (
            <Button key={name} size="sm" variant={active === name ? "default" : "outline"} aria-pressed={active === name}
              className={cn("h-9 rounded-full", name === LOW && active !== name && "border-low/50 bg-low-soft text-low-text")}
              onClick={() => setFilter(active === name ? null : name)}>{name}</Button>
          ))}
        </div>
      )}

      {shown.length ? (
        <ul className="mt-1 divide-y rounded-xl border bg-card">
          {shown.map((product) => <StockRow key={product.id} product={product} />)}
        </ul>
      ) : (
        <p className="py-12 text-center text-muted-foreground">Nenhum produto encontrado.</p>
      )}
    </>
  );
}

function StockRow({ product }: { product: Product }) {
  const [, startTransition] = useTransition();
  const [quantity, addQuantity] = useOptimistic(product.quantity, (now, delta: number) => Math.max(0, now + delta));
  const current = { ...product, quantity };
  const low = isLow(current);

  const move = (delta: 1 | -1) => startTransition(async () => {
    addQuantity(delta);
    const result = await applyBatch({
      requestId: crypto.randomUUID(), direction: delta > 0 ? "in" : "out", source: "manual",
      items: [{ product_id: product.id, quantity: 1 }],
    }).catch(() => ({ ok: false as const, error: "Sem conexão. A quantidade não mudou." }));
    if (!result.ok) toast.error(result.error);
  });

  return (
    <li className="flex items-center gap-2 py-2 pr-2 pl-4">
      <Link href={`/produtos/${product.id}`} className="min-w-0 flex-1 rounded-md py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="line-clamp-2 font-medium">{product.name}</span>
        <span className={cn("text-sm tabular-nums", low ? "font-medium text-low-text" : "text-muted-foreground")}>
          {formatQuantity(quantity, product.unit)}{low && ", acabando"}
        </span>
        <Level product={current} className="mt-2 max-w-56" />
      </Link>
      <Button variant="ghost" size="icon" className="size-11" disabled={quantity <= 0} aria-label={`Usar 1 de ${product.name}`} onClick={() => move(-1)}>
        <MinusIcon className="size-5" />
      </Button>
      <Button variant="ghost" size="icon" className="size-11" aria-label={`Somar 1 a ${product.name}`} onClick={() => move(1)}>
        <PlusIcon className="size-5" />
      </Button>
    </li>
  );
}
