import type { Metadata } from "next";
import { FreshVisit } from "@/components/fresh-visit";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Novo produto" };

export default function NewProductPage() {
  return <FreshVisit><ProductForm product={null} /></FreshVisit>;
}
