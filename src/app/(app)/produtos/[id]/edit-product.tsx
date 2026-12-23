"use client";

import { useParams } from "next/navigation";
import NotFound from "@/app/not-found";
import { useHousehold } from "@/components/household-data";
import { ProductForm } from "../product-form";

export function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const product = useHousehold().products.find((p) => p.id === id);
  if (!product) return <NotFound />;
  return <ProductForm key={`${product.id}-${product.quantity}`} product={product} />;
}
