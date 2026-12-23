import "server-only";
import { normalizeBarcode } from "./barcode";
import type { CatalogProduct } from "./types";

// Base colaborativa e gratuita. Cobre alimentos, higiene, limpeza e pets.
const BASE = "https://world.openfoodfacts.org";
const FIELDS = "code,product_name,product_name_pt,brands,image_front_small_url,product_type";

type Raw = {
  code?: string;
  product_name?: string;
  product_name_pt?: string;
  brands?: string | string[];
  image_front_small_url?: string;
  product_type?: string;
};

const CATEGORY: Record<string, string> = { beauty: "Higiene", petfood: "Pets", food: "Mercearia" };

export function toCatalogProduct(raw: Raw | undefined, code: string): CatalogProduct | null {
  const name = (raw?.product_name_pt || raw?.product_name)?.trim();
  if (!raw || !name) return null;
  const brands = Array.isArray(raw.brands) ? raw.brands[0] : raw.brands?.split(",")[0];
  const image = raw.image_front_small_url;
  return {
    code,
    name: name.slice(0, 120),
    brand: brands?.trim().slice(0, 80) || null,
    category: CATEGORY[raw.product_type ?? ""] ?? "Outros",
    image_url: image?.startsWith("https://") ? image : null,
  };
}

async function get(path: string) {
  const response = await fetch(BASE + path, {
    headers: { "User-Agent": "HomeInventoryApp/1.0" },
    signal: AbortSignal.timeout(8000),
    next: { revalidate: 60 * 60 * 24 * 7 },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Catálogo respondeu ${response.status}`);
  return response.json();
}

export async function findByBarcode(code: string) {
  const data = await get(`/api/v3/product/${code}?product_type=all&fields=${FIELDS}`);
  return toCatalogProduct(data?.product, code);
}

export async function searchByName(query: string) {
  const params = new URLSearchParams({
    search_terms: query, json: "1", page_size: "20", fields: FIELDS,
    tagtype_0: "countries", tag_contains_0: "contains", tag_0: "brazil", action: "process",
  });
  const data = (await get(`/cgi/search.pl?${params}`)) as { products?: Raw[] } | null;
  return (data?.products ?? []).flatMap((raw) => {
    const code = normalizeBarcode(raw.code ?? "");
    return (code && toCatalogProduct(raw, code)) || [];
  }).slice(0, 8);
}
