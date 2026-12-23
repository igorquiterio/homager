"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { applyBatch, type BatchItem } from "@/app/actions";
import { QuantityInput } from "@/components/quantity-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { formatPurchase } from "@/lib/stock";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ReviewRow = {
  key: string;
  include: boolean;
  /** null: ainda não existe no estoque. */
  product: Product | null;
  name: string;
  quantity: number | null;
  barcode?: string;
  brand?: string | null;
  category?: string;
  image_url?: string | null;
  /** Item da lista sem produto: sai da lista mesmo que não vá para o estoque. */
  listItemId?: string;
};

type Props = {
  title: string;
  description: string;
  direction: "in" | "out";
  source: "scan" | "shopping";
  rows: ReviewRow[];
  products: Product[];
  onClose: () => void;
  onDone: () => void;
};

/** Confirmação antes de mexer no estoque. Também servirá para os itens lidos da Nota Paraná. */
export function ReviewDialog({ title, description, direction, source, rows: initial, products, onClose, onDone }: Props) {
  const [rows, setRows] = useState(initial);
  const [requestId] = useState(() => crypto.randomUUID());
  const [pending, startTransition] = useTransition();
  const update = (key: string, patch: Partial<ReviewRow>) =>
    setRows((all) => all.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const chosen = rows.filter((r) => r.include);
  const removeFromList = rows.flatMap((r) => r.listItemId ?? []);
  const problem = chosen.some((r) => !r.quantity)
    ? "Preencha as quantidades com um número maior que zero."
    : chosen.some((r) => !r.product && (direction === "out" || !r.name.trim()))
      ? direction === "out" ? "Escolha o produto de cada código, ou desmarque." : "Dê um nome aos produtos novos, ou desmarque."
      : null;

  function confirm() {
    // O mesmo produto pode vir de códigos diferentes; cada código segue na sua linha.
    const items: BatchItem[] = chosen.map((r) => ({
      quantity: r.quantity!,
      barcode: r.barcode,
      ...(r.product
        ? { product_id: r.product.id }
        : { new: { name: r.name, brand: r.brand, category: r.category, image_url: r.image_url } }),
    }));
    startTransition(async () => {
      const result = await applyBatch({ requestId, direction, source, items, removeFromList }).catch(() => ({
        ok: false as const, error: "Sem conexão. Nada foi perdido: confira a internet e confirme de novo.",
      }));
      if (!result.ok) return void toast.error(result.error);
      toast.success(direction === "in" ? "Estoque atualizado" : "Baixa registrada");
      onDone();
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="flex max-h-[88dvh] flex-col gap-4 p-5" showCloseButton={!pending}>
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-xl">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <ul className="-mx-5 min-h-0 flex-1 divide-y overflow-y-auto border-y px-5">
          {rows.map((row) => (
            <li key={row.key} className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2 py-3.5">
              <Checkbox id={`inc-${row.key}`} className="mt-0.5 size-6" checked={row.include}
                onCheckedChange={(value) => update(row.key, { include: value === true })} />
              <div className={cn("grid min-w-0 gap-2", !row.include && "text-muted-foreground")}>
                <label htmlFor={`inc-${row.key}`} className="min-w-0 font-medium break-words">
                  {row.product?.name ?? (row.name || `Código ${row.barcode}`)}
                  <span className="block text-sm font-normal text-muted-foreground">{hint(row, direction)}</span>
                </label>
                {row.include && (
                  <>
                    {!row.product && direction === "in" && (
                      <Input aria-label="Nome do produto" placeholder="Nome do produto" className="h-10" maxLength={120}
                        value={row.name} onChange={(e) => update(row.key, { name: e.target.value })} />
                    )}
                    {row.barcode && !row.product?.product_barcodes.some((b) => b.code === row.barcode) && (
                      <NativeSelect aria-label="Produto do estoque" className="h-10" value={row.product?.id ?? ""}
                        onChange={(e) => update(row.key, { product: products.find((p) => p.id === e.target.value) ?? null })}>
                        <NativeSelectOption value="">
                          {direction === "in" ? "Criar produto novo" : "Escolher o produto"}
                        </NativeSelectOption>
                        {products.map((p) => <NativeSelectOption key={p.id} value={p.id}>{p.name}</NativeSelectOption>)}
                      </NativeSelect>
                    )}
                    <QuantityInput label={`quantidade de ${row.product?.name ?? row.name}`} value={row.quantity}
                      step={direction === "in" ? row.product?.units_per_package ?? 1 : 1}
                      onChange={(quantity) => update(row.key, { quantity })} />
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>

        {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
        <DialogFooter className="flex-row *:flex-1">
          <Button variant="outline" className="h-11" onClick={onClose} disabled={pending}>Voltar</Button>
          <Button className="h-11" onClick={confirm} disabled={pending || !!problem || (!chosen.length && !removeFromList.length)}>
            {pending && <Spinner />}
            {direction === "in" ? (chosen.length ? "Guardar" : "Tirar da lista") : "Dar baixa"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function hint(row: ReviewRow, direction: "in" | "out") {
  if (row.listItemId && !row.include) return "Só sai da lista. Marque para guardar no estoque.";
  if (!row.include) return "Não será lançado";
  if (!row.product) return direction === "in" ? "Produto novo" : "Código ainda não cadastrado";
  const { product, quantity } = row;
  return quantity ? formatPurchase(quantity, product.unit, product.units_per_package) : `Em ${product.unit}`;
}
