import type { Metadata } from "next";
import { getProducts, getShoppingItems } from "@/lib/queries";
import { ShoppingList } from "./shopping-list";

export const metadata: Metadata = { title: "Lista de compras" };

export default async function ListPage() {
  const [products, items] = await Promise.all([getProducts(), getShoppingItems()]);
  return <ShoppingList products={products} items={items} />;
}
