export const UNITS = ["pacote", "un", "kg", "g", "L", "ml"] as const;
export type Unit = (typeof UNITS)[number];

export const CATEGORIES = [
  "Mercearia", "Hortifruti", "Carnes", "Frios e laticínios", "Congelados", "Padaria",
  "Bebidas", "Limpeza", "Higiene", "Pets", "Outros",
] as const;

export type Product = {
  id: string;
  name: string;
  brand: string | null;
  category: string;
  unit: Unit;
  units_per_package: number | null;
  quantity: number;
  min_quantity: number | null;
  ideal_quantity: number | null;
  image_url: string | null;
  product_barcodes: { code: string }[];
};

export type ShoppingItem = {
  id: string;
  product_id: string | null;
  name: string | null;
  quantity: number;
};

export type Member = {
  user_id: string;
  role: "admin" | "member";
  profiles: { name: string; email: string | null; avatar_url: string | null };
};

export type CatalogProduct = {
  code: string;
  name: string;
  brand: string | null;
  category: string;
  image_url: string | null;
};

export type Result = { ok: true } | { ok: false; error: string };
