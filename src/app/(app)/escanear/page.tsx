import type { Metadata } from "next";
import { getProducts } from "@/lib/queries";
import { ScanSession } from "./scan-session";

export const metadata: Metadata = { title: "Escanear" };

export default async function ScanPage() {
  return <ScanSession products={await getProducts()} />;
}
