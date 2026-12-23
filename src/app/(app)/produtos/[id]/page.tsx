import { connection } from "next/server";
import { Suspense } from "react";
import { FreshVisit } from "@/components/fresh-visit";
import { formatNumber } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import Loading from "../../loading";
import { EditProduct } from "./edit-product";

type Movement = { id: number; delta: number; quantity_after: number; created_at: string; profiles: { name: string } | null };

const when = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

export default function ProductPage({ params }: PageProps<"/produtos/[id]">) {
  return (
    <FreshVisit>
      <Suspense fallback={<Loading />}><EditProduct /></Suspense>
      <Suspense><Movements params={params} /></Suspense>
    </FreshVisit>
  );
}

async function Movements({ params }: Pick<PageProps<"/produtos/[id]">, "params">) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const { data: movements } = await supabase.from("stock_movements")
    .select("id, delta, quantity_after, created_at, profiles(name)")
    .eq("product_id", id).order("id", { ascending: false }).limit(10).returns<Movement[]>();
  if (!movements?.length) return null;

  return (
    <section className="mt-10">
      <h2 className="mb-2 text-lg font-semibold">Últimas mudanças</h2>
      <ul className="divide-y text-sm">
        {movements.map((m) => (
          <li key={m.id} className="flex justify-between gap-4 py-2.5">
            <span className="tabular-nums">
              {m.delta > 0 ? "Entrou" : "Saiu"} {formatNumber(Math.abs(m.delta))}, ficou {formatNumber(m.quantity_after)}
            </span>
            <span className="text-right text-muted-foreground">{m.profiles?.name.split(" ")[0]} {when.format(new Date(m.created_at))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
