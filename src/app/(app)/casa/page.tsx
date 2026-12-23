import type { Metadata } from "next";
import { FreshVisit } from "@/components/fresh-visit";
import { InstallCard } from "@/components/install";
import { Notifications } from "@/components/notifications";
import { Household } from "./household";

export const metadata: Metadata = { title: "Casa" };

export default function HouseholdPage() {
  return (
    <FreshVisit>
      <Household>
        <section className="grid gap-4">
          <h2 className="text-lg font-semibold">Neste aparelho</h2>
          <div className="rounded-xl border bg-card p-4"><Notifications /></div>
          <InstallCard />
        </section>
      </Household>
    </FreshVisit>
  );
}
