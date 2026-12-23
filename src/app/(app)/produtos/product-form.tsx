"use client";

import { ArrowLeftIcon, CameraIcon, GlobeIcon, Trash2Icon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteProduct, saveProduct } from "@/app/actions";
import { CodeEntry } from "@/components/code-entry";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { Pot } from "@/components/pot";
import { QuantityInput } from "@/components/quantity-input";
import { Scanner } from "@/components/scanner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { formatNumber, formatQuantity, suggestedPurchase } from "@/lib/stock";
import { CATEGORIES, UNITS, type CatalogProduct, type Product, type Unit } from "@/lib/types";

const UNIT_LABEL: Record<Unit, string> = {
  pacote: "Pacote ou embalagem", un: "Unidade", kg: "Quilo (kg)", g: "Grama (g)", L: "Litro (L)", ml: "Mililitro (ml)",
};

export function ProductForm({ product }: { product: Product | null }) {
  const router = useRouter();
  // Mais de um formulário pode estar na página: o Next mantém escondidas as últimas telas visitadas.
  const uid = useId();
  const [name, setName] = useState(product?.name ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [category, setCategory] = useState(product?.category ?? "Mercearia");
  const [unit, setUnit] = useState<Unit>(product?.unit ?? "pacote");
  const [perPackage, setPerPackage] = useState(product?.units_per_package ? formatNumber(product.units_per_package).replaceAll(".", "") : "");
  const [quantity, setQuantity] = useState<number | null>(product?.quantity ?? 1);
  const [restock, setRestock] = useState(product?.min_quantity != null);
  const [min, setMin] = useState<number | null>(product?.min_quantity ?? 1);
  const [ideal, setIdeal] = useState<number | null>(product?.ideal_quantity ?? 3);
  const [codes, setCodes] = useState(product?.product_barcodes.map((b) => b.code) ?? []);
  const [image, setImage] = useState(product?.image_url ?? null);
  const [camera, setCamera] = useState(false);
  const [found, setFound] = useState<CatalogProduct[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [pending, startTransition] = useTransition();

  const packageSize = unit !== "pacote" && perPackage.trim() ? Number(perPackage.replace(",", ".")) : null;
  const problem = !name.trim() ? "Dê um nome ao produto."
    : quantity === null ? "Preencha quanto você tem agora."
    : packageSize !== null && !(packageSize > 0) ? "Confira quantas unidades vêm no pacote."
    : restock && (min === null || ideal === null) ? "Preencha a quantidade mínima e a ideal."
    : restock && ideal! <= min! ? "A quantidade ideal precisa ser maior que a mínima."
    : null;

  const addCode = (code: string) => {
    setCamera(false);
    setCodes((all) => (all.includes(code) ? all : [...all, code]));
  };

  function choose(item: CatalogProduct) {
    addCode(item.code);
    setName(item.name);
    setBrand(item.brand ?? "");
    setCategory(item.category);
    setImage(item.image_url);
    setFound(null);
  }

  async function searchOnline() {
    setSearching(true);
    try {
      const response = await fetch(`/api/catalogo?q=${encodeURIComponent(name.trim().slice(0, 80))}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setFound(data.products);
    } catch {
      toast.error("A busca online não respondeu. Você pode continuar à mão.");
    } finally {
      setSearching(false);
    }
  }

  const submit = () => startTransition(async () => {
    const result = await saveProduct(product?.id ?? null, {
      name: name.trim(), brand: brand.trim() || null, category, unit, units_per_package: packageSize,
      min_quantity: restock ? min : null, ideal_quantity: restock ? ideal : null, image_url: image,
    }, quantity!, codes).catch(() => ({ ok: false as const, error: "Sem conexão. Tente salvar de novo." }));
    if (!result.ok) return void toast.error(result.error);
    toast.success("Produto salvo");
    router.push("/");
  });

  const preview = restock && !problem
    ? suggestedPurchase({ quantity: min!, min_quantity: min, ideal_quantity: ideal, units_per_package: packageSize })
    : null;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!problem) submit(); }}>
      <PageHeader title={product?.name ?? "Novo produto"}
        detail={quantity === null ? undefined : formatQuantity(quantity, unit)}
        before={
          <Button asChild variant="ghost" size="icon" className="-mr-1 -ml-2 size-11 hover:bg-band-shelf hover:text-band-foreground dark:hover:bg-band-shelf">
            <Link href="/" aria-label="Voltar ao estoque"><ArrowLeftIcon className="size-5" /></Link>
          </Button>
        }
        action={<Pot className="text-foreground" product={{
          category, quantity: quantity ?? 0, min_quantity: restock ? min : null, ideal_quantity: restock ? ideal : null, units_per_package: packageSize,
        }} />} />

      <FieldGroup className="mt-6">
        <Field>
          <FieldLabel htmlFor={`${uid}-nome`}>Nome</FieldLabel>
          <Input id={`${uid}-nome`} className="h-11" maxLength={120} required autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="button" variant="outline" className="h-11 w-full" disabled={name.trim().length < 3 || searching} onClick={searchOnline}>
            {searching ? <Spinner /> : <GlobeIcon />} Buscar marca e código online
          </Button>
          {found && (found.length ? (
            <ul className="divide-y rounded-lg border bg-card">
              {found.map((item) => (
                <li key={item.code}>
                  <button type="button" className="w-full px-3 py-2.5 text-left hover:bg-accent" onClick={() => choose(item)}>
                    <span className="block font-medium">{item.name}</span>
                    <span className="text-sm text-muted-foreground">{[item.brand, item.code].filter(Boolean).join(", ")}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <FieldDescription>Nada encontrado com esse nome. Continue à mão ou use a câmera.</FieldDescription>)}
        </Field>

        <Field>
          <FieldLabel htmlFor={`${uid}-marca`}>Marca (opcional)</FieldLabel>
          <Input id={`${uid}-marca`} className="h-11" maxLength={80} autoComplete="off" value={brand} onChange={(e) => setBrand(e.target.value)} />
        </Field>

        <Field>
          <FieldLabel htmlFor={`${uid}-categoria`}>Categoria</FieldLabel>
          <NativeSelect id={`${uid}-categoria`} className="h-11" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <NativeSelectOption key={c}>{c}</NativeSelectOption>)}
          </NativeSelect>
        </Field>

        <Field>
          <FieldLabel htmlFor={`${uid}-unidade`}>Contar por</FieldLabel>
          <NativeSelect id={`${uid}-unidade`} className="h-11" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
            {UNITS.map((u) => <NativeSelectOption key={u} value={u}>{UNIT_LABEL[u]}</NativeSelectOption>)}
          </NativeSelect>
        </Field>

        {unit !== "pacote" && (
          <Field>
            <FieldLabel htmlFor={`${uid}-por-pacote`}>Quanto vem no pacote, em {unit} (opcional)</FieldLabel>
            <Input id={`${uid}-por-pacote`} className="h-11" inputMode="decimal" value={perPackage} onChange={(e) => setPerPackage(e.target.value)} />
            <FieldDescription>Um pacote de papel higiênico com 16 rolos: conte por unidade e escreva 16.</FieldDescription>
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor={`${uid}-quantidade`}>Quanto tem agora</FieldLabel>
          <QuantityInput id={`${uid}-quantidade`} label="quantidade atual" value={quantity} onChange={setQuantity} />
        </Field>

        <div className="grid gap-5 rounded-xl border bg-card p-4">
          <div className="flex items-start justify-between gap-4">
            <label htmlFor={`${uid}-repor`} className="grid gap-0.5">
              <span className="font-medium">Repor automaticamente</span>
              <span className="text-sm text-muted-foreground">Entra na lista de compras ao chegar à quantidade mínima.</span>
            </label>
            <Switch id={`${uid}-repor`} className="mt-1" checked={restock} onCheckedChange={setRestock} />
          </div>
          {restock && (
            <>
              <div className="flex flex-wrap justify-between gap-x-3 gap-y-4">
                <div className="grid gap-2">
                  <FieldLabel htmlFor={`${uid}-minima`}>Mínima</FieldLabel>
                  <QuantityInput id={`${uid}-minima`} label="quantidade mínima" value={min} onChange={setMin} />
                </div>
                <div className="grid gap-2">
                  <FieldLabel htmlFor={`${uid}-ideal`}>Ideal</FieldLabel>
                  <QuantityInput id={`${uid}-ideal`} label="quantidade ideal" value={ideal} onChange={setIdeal} />
                </div>
              </div>
              {preview !== null && (
                <p className="text-sm text-muted-foreground">
                  Ao chegar a {formatQuantity(min!, unit)}, a lista pede {formatQuantity(preview, unit)}
                  {packageSize ? `, em pacotes de ${formatNumber(packageSize)}` : ""}.
                </p>
              )}
            </>
          )}
        </div>

        <fieldset className="grid gap-3">
          <legend className="mb-2 text-sm font-medium">Códigos de barras (opcional)</legend>
          {codes.length > 0 && (
            <ul className="divide-y rounded-lg border bg-card">
              {codes.map((code) => (
                <li key={code} className="flex items-center justify-between pl-3 tabular-nums">
                  {code}
                  <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`Remover o código ${code}`}
                    onClick={() => setCodes((all) => all.filter((c) => c !== code))}><XIcon /></Button>
                </li>
              ))}
            </ul>
          )}
          {camera
            ? <Scanner onCode={addCode} />
            : <Button type="button" variant="outline" className="h-11" onClick={() => setCamera(true)}><CameraIcon /> Ler com a câmera</Button>}
          <CodeEntry onCode={addCode} action="Adicionar" />
        </fieldset>

        <div className="grid gap-2">
          {problem && name && <p role="alert" className="text-sm text-destructive">{problem}</p>}
          <Button type="submit" className="h-12 text-base" disabled={pending || !!problem}>{pending && <Spinner />} Salvar produto</Button>
          {product && (
            <ConfirmButton variant="ghost" className="h-11 text-destructive" title={`Excluir ${product.name}?`}
              description="O produto, os códigos e o histórico dele somem para toda a casa. Não dá para desfazer." confirm="Excluir"
              onConfirm={async () => {
                const result = await deleteProduct(product.id);
                if (result.ok) router.push("/");
                return result;
              }}>
              <Trash2Icon /> Excluir produto
            </ConfirmButton>
          )}
        </div>
      </FieldGroup>
    </form>
  );
}
