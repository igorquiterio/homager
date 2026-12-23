import type { Product, ShoppingItem, Unit } from "./types";

type Levels = Pick<Product, "quantity" | "min_quantity" | "ideal_quantity" | "units_per_package">;

const round = (n: number) => Math.round(n * 1000) / 1000;

export function isLow(p: Levels) {
  return p.min_quantity !== null && p.quantity <= p.min_quantity;
}

/** Quanto comprar para voltar à quantidade ideal, em pacotes fechados quando o produto vem em pacote. */
export function suggestedPurchase(p: Levels): number | null {
  if (!isLow(p) || p.ideal_quantity === null) return null;
  const missing = round(p.ideal_quantity - p.quantity);
  if (!p.units_per_package) return missing;
  return round(Math.ceil(round(missing / p.units_per_package)) * p.units_per_package);
}

export type ShoppingEntry = {
  key: string;
  product: Product | null;
  name: string;
  quantity: number;
  auto: boolean;
  itemId: string | null;
};

/** Junta o que o estoque pede com o que foi adicionado à mão; se os dois pedem o mesmo produto, vale o maior. */
export function buildShoppingList(products: Product[], items: ShoppingItem[]): ShoppingEntry[] {
  const manual = new Map(items.filter((i) => i.product_id).map((i) => [i.product_id, i]));
  const entries: ShoppingEntry[] = [];
  for (const product of products) {
    const suggested = suggestedPurchase(product);
    const item = manual.get(product.id);
    if (suggested === null && !item) continue;
    entries.push({
      key: product.id,
      product,
      name: product.name,
      quantity: Math.max(suggested ?? 0, item?.quantity ?? 0),
      auto: suggested !== null,
      itemId: item?.id ?? null,
    });
  }
  for (const item of items) {
    if (item.product_id) continue;
    entries.push({ key: item.id, product: null, name: item.name!, quantity: item.quantity, auto: false, itemId: item.id });
  }
  return entries;
}

const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
export const formatNumber = (n: number) => number.format(n);

export function formatQuantity(quantity: number, unit: Unit) {
  const label = unit === "pacote" && quantity > 1 ? "pacotes" : unit;
  return `${number.format(quantity)} ${label}`;
}

/** "16 un (1 pacote)" quando a quantidade fecha pacotes inteiros. */
export function formatPurchase(quantity: number, unit: Unit, unitsPerPackage: number | null) {
  const base = formatQuantity(quantity, unit);
  if (!unitsPerPackage) return base;
  const packages = quantity / unitsPerPackage;
  return Number.isInteger(packages) ? `${base} (${formatQuantity(packages, "pacote")})` : base;
}

/** Aceita "1,5" e "1.5". Devolve null para o que não for um número válido. */
export function parseQuantity(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const value = round(Number(clean));
  return value < 1_000_000 ? value : null;
}
