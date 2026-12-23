"use client";

import { PlusIcon, ShoppingBasketIcon, XIcon } from "lucide-react";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import { addToList, removeFromList } from "@/app/actions";
import { useHousehold } from "@/components/household-data";
import { PageHeader } from "@/components/page-header";
import { QuantityInput } from "@/components/quantity-input";
import { ReviewDialog, type ReviewRow } from "@/components/review-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { buildShoppingList, formatNumber, formatPurchase, formatQuantity, type ShoppingEntry } from "@/lib/stock";
import { CATEGORIES, type Product } from "@/lib/types";
import { cn } from "@/lib/utils";

// O que já foi para o carrinho fica no aparelho: o celular pode fechar o app no meio do mercado.
const STORAGE = "carrinho";
const cartListeners = new Set<() => void>();
const cart = {
  read: () => localStorage.getItem(STORAGE) ?? "[]",
  write(keys: string[]) {
    localStorage.setItem(STORAGE, JSON.stringify(keys));
    cartListeners.forEach((notify) => notify());
  },
  subscribe(notify: () => void) {
    cartListeners.add(notify);
    return () => void cartListeners.delete(notify);
  },
};

const toRow = (entry: ShoppingEntry): ReviewRow => ({
  key: entry.key,
  include: entry.product !== null,
  product: entry.product,
  name: entry.name,
  quantity: entry.quantity,
  listItemId: entry.product ? undefined : entry.itemId!,
});

export function ShoppingList() {
  const { products, items } = useHousehold();
  const entries = buildShoppingList(products, items);
  const saved = useSyncExternalStore(cart.subscribe, cart.read, () => "[]");
  const picked = new Set<string>(JSON.parse(saved));
  const inCart = entries.filter((e) => picked.has(e.key));
  const [review, setReview] = useState<ReviewRow[] | null>(null);

  const toggle = (key: string) =>
    cart.write(entries.map((e) => e.key).filter((k) => (k === key ? !picked.has(k) : picked.has(k))));

  const groups = [...CATEGORIES, "Fora do estoque"].flatMap((name) => {
    const group = entries.filter((e) => (e.product?.category ?? "Fora do estoque") === name);
    return group.length ? [{ name, group }] : [];
  });

  return (
    <>
      <PageHeader title="Lista de compras"
        detail={entries.length ? `${inCart.length} de ${entries.length} no carrinho` : undefined}>
        {entries.length > 0 && (
          <div aria-hidden="true" className="-mt-1 h-2 overflow-hidden rounded-full bg-band-shelf">
            <div className="h-full origin-left rounded-full bg-low transition-transform duration-300 ease-out" style={{ transform: `scaleX(${inCart.length / entries.length})` }} />
          </div>
        )}
        <AddItem products={products} />
      </PageHeader>

      {groups.length ? groups.map(({ name, group }) => (
        <section key={name} className="mt-5">
          <h2 className="font-sans text-sm font-semibold tracking-normal text-primary">{name}</h2>
          <ul>
            {group.map((entry) => <ListRow key={entry.key} entry={entry} picked={picked.has(entry.key)} onToggle={() => toggle(entry.key)} />)}
          </ul>
        </section>
      )) : (
        <div className="mt-12 grid justify-items-center gap-2 text-center">
          <ShoppingBasketIcon aria-hidden="true" className="mb-1 size-12 text-primary" strokeWidth={1.5} />
          <p className="font-heading text-xl font-semibold">Nada para comprar</p>
          <p className="mx-auto max-w-sm text-muted-foreground">
            Os produtos com reposição automática aparecem aqui sozinhos quando chegam à quantidade mínima.
          </p>
        </div>
      )}

      {inCart.length > 0 && (
        <>
          <div className="h-20" />
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 border-t bg-card p-3">
            <Button className="mx-auto flex h-12 w-full max-w-2xl text-base" onClick={() => setReview(inCart.map(toRow))}>
              Comprei {inCart.length} {inCart.length === 1 ? "item" : "itens"}
            </Button>
          </div>
        </>
      )}

      {review && (
        <ReviewDialog title="Guardar as compras" source="shopping" direction="in" rows={review} products={products}
          description="Confira o que veio. O que ficar desmarcado não entra no estoque."
          onClose={() => setReview(null)} onDone={() => { setReview(null); cart.write([]); }} />
      )}
    </>
  );
}

function ListRow({ entry, picked, onToggle }: { entry: ShoppingEntry; picked: boolean; onToggle: () => void }) {
  const [pending, startTransition] = useTransition();
  const { product } = entry;
  const id = `item-${entry.key}`;
  return (
    <li className="flex items-center gap-3 border-b-2 border-shelf">
      <Checkbox id={id} className="size-7 rounded-md border-2 border-pot-edge bg-card" checked={picked} onCheckedChange={onToggle} />
      <label htmlFor={id} className={cn("min-w-0 flex-1 py-3.5", picked && "text-muted-foreground")}>
        <span className={cn("block font-medium break-words", picked && "line-through")}>{entry.name}</span>
        <span className="text-sm text-muted-foreground tabular-nums">
          {product ? formatPurchase(entry.quantity, product.unit, product.units_per_package) : formatNumber(entry.quantity)}
          {entry.auto && product && `, restam ${formatQuantity(product.quantity, product.unit)}`}
        </span>
      </label>
      {/* Um item automático só sai da lista quando o estoque é reposto. */}
      {entry.itemId && !entry.auto && (
        <Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`Tirar ${entry.name} da lista`} disabled={pending}
          onClick={() => startTransition(async () => {
            const result = await removeFromList(entry.itemId!);
            if (!result.ok) toast.error(result.error);
          })}>{pending ? <Spinner /> : <XIcon />}</Button>
      )}
    </li>
  );
}

function AddItem({ products }: { products: Product[] }) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState<number | null>(1);
  const [pending, startTransition] = useTransition();
  const match = products.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());

  return (
    <form className="grid rounded-lg bg-card text-card-foreground" onSubmit={(e) => {
      e.preventDefault();
      if (!name.trim() || !quantity) return;
      startTransition(async () => {
        const result = await addToList(match ? { productId: match.id } : { name }, quantity)
          .catch(() => ({ ok: false as const, error: "Sem conexão. Tente de novo." }));
        if (!result.ok) return void toast.error(result.error);
        setName("");
        setQuantity(1);
      });
    }}>
      <Input list="produtos" aria-label="Adicionar item" placeholder="Adicionar item" className="h-11 border-transparent dark:bg-transparent" maxLength={120} autoComplete="off"
        value={name} onChange={(e) => setName(e.target.value)} />
      <datalist id="produtos">{products.map((p) => <option key={p.id} value={p.name} />)}</datalist>
      {name.trim() && (
        <div className="flex items-center justify-between gap-3 border-t p-3">
          <div className="flex items-center gap-2">
            <QuantityInput label="quantidade" value={quantity} onChange={setQuantity} />
            {match && <span className="text-sm text-muted-foreground">{match.unit}</span>}
          </div>
          <Button className="h-11" disabled={pending || !quantity}>{pending ? <Spinner /> : <PlusIcon />} Adicionar</Button>
        </div>
      )}
    </form>
  );
}
