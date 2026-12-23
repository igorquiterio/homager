import { connection } from "next/server";
import { Suspense } from "react";
import { HouseholdProvider } from "@/components/household-data";
import { LiveRefresh } from "@/components/live-refresh";
import { Nav } from "@/components/nav";
import { requireMembership } from "@/lib/household";
import { getMembers, getProducts, getShoppingItems } from "@/lib/queries";
import { buildShoppingList } from "@/lib/stock";
import Loading from "./loading";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<><Main><Loading /></Main><Nav /></>}>
      <Home>{children}</Home>
    </Suspense>
  );
}

// Lido a cada visita, com a sessão de quem pede. Não use "use cache" aqui: os dados são privados de cada casa.
async function Home({ children }: { children: React.ReactNode }) {
  // O pré-carregamento dos links para aqui: não consulta o banco nem leva dados da casa.
  await connection();
  const [membership, members, products, items] = await Promise.all([
    requireMembership(), getMembers(), getProducts(), getShoppingItems(),
  ]);
  return (
    <HouseholdProvider value={{ ...membership, members, products, items }}>
      <Main>{children}</Main>
      <Nav listCount={buildShoppingList(products, items).length} />
      <LiveRefresh householdId={membership.householdId} />
    </HouseholdProvider>
  );
}

function Main({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-2xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">{children}</main>;
}
