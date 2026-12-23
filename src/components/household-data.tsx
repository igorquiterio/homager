"use client";

import { createContext, use } from "react";
import type { Member, Product, ShoppingItem } from "@/lib/types";

export type HouseholdData = {
  userId: string;
  householdId: string;
  householdName: string;
  isAdmin: boolean;
  members: Member[];
  products: Product[];
  items: ShoppingItem[];
};

const HouseholdContext = createContext<HouseholdData | null>(null);

/** Os dados da casa são lidos uma vez, no layout, e todas as abas usam a mesma cópia: trocar de aba não espera o servidor. */
export function HouseholdProvider({ value, children }: { value: HouseholdData; children: React.ReactNode }) {
  return <HouseholdContext value={value}>{children}</HouseholdContext>;
}

export function useHousehold() {
  const data = use(HouseholdContext);
  if (!data) throw new Error("useHousehold precisa estar dentro de HouseholdProvider");
  return data;
}
