import { FreshVisit } from "@/components/fresh-visit";
import { InstallCard } from "@/components/install";
import { StockList } from "./stock-list";

export default function StockPage() {
  return (
    <FreshVisit>
      <StockList />
      <div className="mt-8"><InstallCard dismissible /></div>
    </FreshVisit>
  );
}
