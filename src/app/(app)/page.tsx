import { InstallCard } from "@/components/install";
import { requireMembership } from "@/lib/household";
import { getProducts } from "@/lib/queries";
import { StockList } from "./stock-list";

export default async function StockPage() {
  const [{ householdName }, products] = await Promise.all([requireMembership(), getProducts()]);
  return (
    <>
      <StockList householdName={householdName} products={products} />
      <div className="mt-6"><InstallCard dismissible /></div>
    </>
  );
}
