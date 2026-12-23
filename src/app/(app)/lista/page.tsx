import type { Metadata } from "next";
import { FreshVisit } from "@/components/fresh-visit";
import { ShoppingList } from "./shopping-list";

export const metadata: Metadata = { title: "Lista de compras" };

export default function ListPage() {
  return <FreshVisit><ShoppingList /></FreshVisit>;
}
