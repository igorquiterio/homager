import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";

export const getUserId = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return data.claims.sub;
});

export const getMembership = cache(async () => {
  const userId = await getUserId();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("household_members")
    .select("role, household_id, households(name)")
    .eq("user_id", userId)
    .maybeSingle<{ role: "admin" | "member"; household_id: string; households: { name: string } }>();
  if (error) throw error;
  return data && { userId, householdId: data.household_id, householdName: data.households.name, isAdmin: data.role === "admin" };
});

export async function requireMembership() {
  return (await getMembership()) ?? redirect("/casa/nova");
}
