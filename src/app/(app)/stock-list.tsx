"use client";

import { MinusIcon, PlusIcon, ScanBarcodeIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { applyBatch } from "@/app/actions";
import { PageHeader } from "@/components/page-header";
import { Pot } from "@/components/pot";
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
        <Empty className="px-2 pt-10">
          <EmptyHeader>
            <EmptyShelf />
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
        detail={low.length ? `${low.length} de ${products.length} produtos acabando` : `${products.length} ${products.length === 1 ? "produto" : "produtos"} em dia`}
        action={<Button asChild className="h-11 bg-band-foreground text-band hover:bg-band-foreground/90"><Link href="/produtos/novo"><PlusIcon /> Produto</Link></Button>}>
        <div className="relative text-foreground">
          <SearchIcon className="pointer-events-none absolute top-3 left-3 size-5 text-muted-foreground" />
          <Input type="search" aria-label="Buscar no estoque" placeholder="Buscar no estoque" className="h-11 border-transparent bg-card pl-10 dark:bg-card"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </PageHeader>

      {filters.length > 0 && (
        <div role="group" aria-label="Filtrar" className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-3 pb-1 [scrollbar-width:none]">
          {filters.map((name) => (
            <Button key={name} size="sm" variant={active === name ? "default" : "outline"} aria-pressed={active === name}
              className={cn("h-10 rounded-full px-4", name === LOW && active !== name && "border-low/50 bg-low-soft text-low-text")}
              onClick={() => setFilter(active === name ? null : name)}>{name}{name === LOW && <span className="tabular-nums">{low.length}</span>}</Button>
          ))}
        </div>
      )}

      {shown.length ? (
        <ul>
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
    <li className="flex items-center gap-2 border-b-2 border-shelf">
      <Link href={`/produtos/${product.id}`} className="flex min-w-0 flex-1 items-end gap-3.5 rounded-md pt-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {/* O pote apoia na linha de baixo, que é a prateleira. */}
        <Pot product={current} />
        <span className="min-w-0 flex-1 self-center pb-2">
          <span className="line-clamp-2 leading-snug font-medium">{product.name}</span>
          <span className={cn("text-sm tabular-nums", low ? "font-medium text-low-text" : "text-muted-foreground")}>
            {low && quantity === 0 ? "Acabou" : <>{formatQuantity(quantity, product.unit)}{low && ", acabando"}</>}
          </span>
        </span>
      </Link>
      <Button variant="secondary" size="icon" className="size-11 rounded-full" disabled={quantity <= 0} aria-label={`Usar 1 de ${product.name}`} onClick={() => move(-1)}>
        <MinusIcon className="size-5" />
      </Button>
      <Button variant="secondary" size="icon" className="size-11 rounded-full" aria-label={`Somar 1 a ${product.name}`} onClick={() => move(1)}>
        <PlusIcon className="size-5" />
      </Button>
    </li>
  );
}

const EMPTY_POT = { quantity: 0, min_quantity: null, ideal_quantity: null, units_per_package: null };

function EmptyShelf() {
  return (
    <div className="mb-3 flex w-52 items-end justify-around border-b-4 border-shelf">
      {["Mercearia", "Frios e laticínios", "Higiene"].map((category) => <Pot key={category} product={{ ...EMPTY_POT, category }} />)}
    </div>
  );
}
