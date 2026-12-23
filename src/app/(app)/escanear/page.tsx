import type { Metadata } from "next";
import { FreshVisit } from "@/components/fresh-visit";
import { ScanSession } from "./scan-session";

export const metadata: Metadata = { title: "Escanear" };

export default function ScanPage() {
  return <FreshVisit><ScanSession /></FreshVisit>;
}
