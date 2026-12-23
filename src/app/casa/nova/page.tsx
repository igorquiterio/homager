import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { EntryShell } from "@/components/entry-shell";
import { getMembership } from "@/lib/household";
import { NewHousehold } from "./new-household";

export const metadata: Metadata = { title: "Criar a casa" };

export default async function NewHouseholdPage() {
  await connection();
  if (await getMembership()) redirect("/");
  return (
    <EntryShell title="Dê um nome à sua casa" text="Você será o admin e poderá convidar mais duas pessoas. Se alguém já criou a casa, peça o link de convite em vez de criar outra.">
      <NewHousehold />
    </EntryShell>
  );
}
