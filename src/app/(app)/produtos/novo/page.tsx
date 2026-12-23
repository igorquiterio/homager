import type { Metadata } from "next";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Novo produto" };

export default function NewProductPage() {
  return <ProductForm product={null} />;
}
