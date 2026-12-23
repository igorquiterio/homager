import { LiveRefresh } from "@/components/live-refresh";
import { Nav } from "@/components/nav";
import { requireMembership } from "@/lib/household";
import { getProducts, getShoppingItems } from "@/lib/queries";
import { buildShoppingList } from "@/lib/stock";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { householdId } = await requireMembership();
  const [products, items] = await Promise.all([getProducts(), getShoppingItems()]);
  return (
    <>
      <main className="mx-auto max-w-2xl px-4 pt-[env(safe-area-inset-top)] pb-[calc(6rem+env(safe-area-inset-bottom))]">{children}</main>
      <Nav listCount={buildShoppingList(products, items).length} />
      <LiveRefresh householdId={householdId} />
    </>
  );
}
