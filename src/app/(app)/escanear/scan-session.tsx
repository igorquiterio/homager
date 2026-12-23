"use client";

import { XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { CodeEntry } from "@/components/code-entry";
import { useHousehold } from "@/components/household-data";
import { PageHeader } from "@/components/page-header";
import { ReviewDialog, type ReviewRow } from "@/components/review-dialog";
import { Scanner } from "@/components/scanner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { CatalogProduct } from "@/lib/types";
import { cn } from "@/lib/utils";

type Scan = { code: string; count: number; lookup: "done" | "loading"; online: CatalogProduct | null };
type Direction = "in" | "out";

export function ScanSession() {
  const { products } = useHousehold();
  const [direction, setDirection] = useState<Direction>("in");
  const [scans, setScans] = useState<Scan[]>([]);
  const [review, setReview] = useState<ReviewRow[] | null>(null);
  const asked = useRef(new Set<string>());

  const known = (code: string) => products.find((p) => p.product_barcodes.some((b) => b.code === code)) ?? null;

  async function add(code: string) {
    const search = !known(code) && !asked.current.has(code);
    setScans((all) => {
      const before = all.find((s) => s.code === code);
      const next: Scan = before ? { ...before, count: before.count + 1 } : { code, count: 1, lookup: search ? "loading" : "done", online: null };
      return [next, ...all.filter((s) => s.code !== code)];
    });
    if (!search) return;
    asked.current.add(code);
    // Sem resposta, o produto segue sem nome e a pessoa preenche na confirmação.
    const online: CatalogProduct | null = await fetch(`/api/codigo/${code}`)
      .then((r) => (r.ok ? r.json() : null)).then((data) => data?.product ?? null).catch(() => null);
    setScans((all) => all.map((s) => (s.code === code ? { ...s, lookup: "done", online } : s)));
  }

  const remove = (code: string) => {
    asked.current.delete(code);
    setScans((all) => all.filter((s) => s.code !== code));
  };

  const openReview = () => setReview(scans.map(({ code, count, online }) => {
    const product = known(code);
    return {
      key: code, include: true, product, barcode: code,
      name: product?.name ?? online?.name ?? "",
      quantity: count * (direction === "in" ? product?.units_per_package ?? 1 : 1),
      brand: online?.brand, category: online?.category, image_url: online?.image_url,
    };
  }));

  const total = scans.reduce((sum, s) => sum + s.count, 0);
  const loading = scans.some((s) => s.lookup === "loading");

  return (
    <>
      <PageHeader title="Escanear">
        <div role="group" aria-label="O que fazer com os produtos" className="grid grid-cols-2 gap-1 rounded-xl bg-band-shelf p-1">
          {([["in", "Guardar"], ["out", "Dar baixa"]] as const).map(([value, label]) => (
            <Button key={value} variant="ghost"
              className={cn("h-11 hover:bg-band/40 hover:text-band-foreground dark:hover:bg-band/40", direction === value && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground dark:hover:bg-primary")} aria-pressed={direction === value}
              onClick={() => setDirection(value)}>{label}</Button>
          ))}
        </div>
      </PageHeader>

      {/* A câmera desliga durante a confirmação para não ler nada por engano. */}
      {review ? <div className="-mx-4 aspect-4/3 bg-black sm:mx-0" /> : <Scanner onCode={add} className="-mx-4 rounded-none sm:mx-0" />}
      <div className="mt-4"><CodeEntry onCode={add} action="Incluir" /></div>

      {scans.length ? (
        <ul aria-live="polite" className="mt-3">
          {scans.map(({ code, count, lookup, online }) => (
            <li key={code} className="flex items-center gap-3 border-b-2 border-shelf">
              <div className="min-w-0 flex-1 py-3">
                <p className="truncate font-medium">{known(code)?.name ?? online?.name ?? (lookup === "loading" ? "Buscando online" : "Produto não encontrado")}</p>
                <p className="text-sm text-muted-foreground tabular-nums">{code}</p>
              </div>
              {lookup === "loading" && <Spinner />}
              <span className="font-semibold tabular-nums"><span className="sr-only">Lido </span>{count}×</span>
              <Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`Descartar ${code}`} onClick={() => remove(code)}><XIcon /></Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-center text-sm text-muted-foreground">
          Passe os produtos um atrás do outro. Nada muda no estoque antes de você confirmar.
        </p>
      )}

      {scans.length > 0 && (
        <>
          <div className="h-20" />
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 border-t bg-card p-3">
            <Button className="mx-auto flex h-12 w-full max-w-2xl text-base" disabled={loading} onClick={openReview}>
              Conferir {total} {total === 1 ? "item" : "itens"}
            </Button>
          </div>
        </>
      )}

      {review && (
        <ReviewDialog title={direction === "in" ? "Guardar no estoque" : "Dar baixa no estoque"} direction={direction} source="scan"
          description={direction === "in" ? "Desmarque o que não for para a casa." : "Confira o que foi usado."}
          rows={review} products={products} onClose={() => setReview(null)}
          onDone={() => { setReview(null); setScans([]); asked.current.clear(); }} />
      )}
    </>
  );
}
