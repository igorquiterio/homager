import type { Metadata } from "next";
import { InstallCard } from "@/components/install";
import { Notifications } from "@/components/notifications";
import { requireMembership } from "@/lib/household";
import { createClient } from "@/lib/supabase/server";
import { Household, type Member } from "./household";

export const metadata: Metadata = { title: "Casa" };

export default async function HouseholdPage() {
  const membership = await requireMembership();
  const supabase = await createClient();
  const { data, error } = await supabase.from("household_members")
    .select("user_id, role, profiles(name, email, avatar_url)").order("joined_at").returns<Member[]>();
  if (error) throw error;

  return (
    <Household {...membership} members={data}>
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">Neste aparelho</h2>
        <div className="rounded-xl border bg-card p-4"><Notifications /></div>
        <InstallCard />
      </section>
    </Household>
  );
}
